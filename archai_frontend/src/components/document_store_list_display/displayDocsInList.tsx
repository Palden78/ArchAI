"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/helpers/unifiedAPI";
import { FileIcon, defaultStyles } from "react-file-icon";
import { KB_DocInterface } from "@/types/knowledge-base";
import { KB_DocListPropsInterface } from "@/types/knowledge-base";
import { distanceToNowUTC8 } from "@/helpers/core";
import { FileXIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { ActionButton } from "../custom/customButton";
import { useRouter } from "next/navigation";
import { DocumentPlusIcon, ChevronLeftIcon, ChevronRightIcon, ArrowTopRightOnSquareIcon } from "@heroicons/react/24/solid";
import { apiService } from "@/helpers/apiService";
import { API_ROUTES } from "@/helpers/apiRoutes";
import { Tag } from "../custom/tag";

const ITEMS_PER_PAGE = 50;
const STATUS_POLLING_INTERVAL_MS = 5000;

export function DisplayDocumentStoreDocs({ KB_ID }: KB_DocListPropsInterface) {
  const [documents, setDocuments] = useState<KB_DocInterface[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const router = useRouter();

  const handleOpenInTab = async (doc: KB_DocInterface) => {
    setOpeningId(doc.id);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") || "" : "";
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:23330";
      const url = `${apiBaseUrl}${API_ROUTES.BUCKET_DOWNLOAD_DOCUMENT}?documentId=${doc.id}`;

      const response = await fetch(url, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });

      if (!response.ok) throw new Error("Failed to open file");

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      window.open(objectUrl, "_blank");
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    } catch (err) {
      console.error("Failed to open document:", err);
    } finally {
      setOpeningId(null);
    }
  };

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let isMounted = true;
    let isFetching = false;

    const fetchDocuments = async (isInitialLoad = false) => {
      if (isFetching) return;

      isFetching = true;

      try {
        const res = await apiService.documentStore.getById(KB_ID);
        if (!isMounted) return;

        setDocuments(res.data.documents);
        setError(null);
      } catch (error) {
        if (!isMounted || !isInitialLoad) return;

        if (error instanceof ApiError) {
          setError(error.message);
        } else {
          setError("Failed to fetch documents");
        }
      } finally {
        if (isMounted && isInitialLoad) {
          setLoading(false);
        }

        isFetching = false;
      }
    };

    void fetchDocuments(true);

    const pollingId = window.setInterval(() => {
      void fetchDocuments();
    }, STATUS_POLLING_INTERVAL_MS);

    return () => {
      isMounted = false;
      window.clearInterval(pollingId);
    };
  }, [KB_ID]);

  // Filter documents based on search query
  const filteredDocuments = documents.filter((doc) =>
    doc.documentName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pagination calculations
  const totalPages = Math.ceil(filteredDocuments.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, filteredDocuments.length);
  const currentDocuments = filteredDocuments.slice(startIndex, endIndex);

  // Get file icon based on extension
  const getFileIcon = (fileName: string) => {
    const extension = fileName?.split('.').pop()?.toLowerCase() || '';

    if (extension === 'pdf') return <FileIcon extension="pdf" {...defaultStyles.pdf} />;
    if (['doc', 'docx'].includes(extension)) return <FileIcon extension="docx" {...defaultStyles.docx} />;
    if (['txt', 'text'].includes(extension)) return <FileIcon extension="txt" {...defaultStyles.txt} />;
    if (['md', 'markdown'].includes(extension)) return <FileIcon extension="md" {...defaultStyles.md} />;
    if (['jpg', 'jpeg'].includes(extension)) return <FileIcon extension="jpg" {...defaultStyles.jpg} />;
    if (extension === 'png') return <FileIcon extension="png" {...defaultStyles.png} />;
    if (extension === 'gif') return <FileIcon extension="gif" {...defaultStyles.gif} />;
    if (extension === 'svg') return <FileIcon extension="svg" {...defaultStyles.svg} />;
    if (['xls', 'xlsx'].includes(extension)) return <FileIcon extension="xlsx" {...defaultStyles.xlsx} />;
    if (['ppt', 'pptx'].includes(extension)) return <FileIcon extension="pptx" {...defaultStyles.pptx} />;
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) return <FileIcon extension="zip" {...defaultStyles.zip} />;

    return (
      <FileIcon extension={extension} color="#E2E8F0" labelColor="#94A3B8" />
    );
  };

  const getDocumentStatus = (doc: KB_DocInterface) =>
    doc.processStatus?.trim() || doc.processing_tasks?.[0]?.status || "UNKNOWN";

  const normalizeStatus = (status: string) =>
    status.trim().toLowerCase().replace(/[_\s]+/g, " ");

  const formatStatusLabel = (status: string) =>
    normalizeStatus(status)
      .split(" ")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  const getStatusAppearance = (status: string) => {
    switch (normalizeStatus(status)) {
      case "completed":
        return "secondary";
      case "failed":
      case "error":
        return "warning";
      case "processing":
        return "primary";
      default:
        return "outline";
    }
  };

  const renderButton = () => (
    <div className="fixed bottom-10 right-8 z-50">
      <ActionButton
        onClick={() => router.push(`/workspace/document-store/${KB_ID}/add`)}
        className="bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))]/90 text-white shadow-lg"
      >
        <DocumentPlusIcon className="w-5 h-5 mr-2" />
        Add Documents
      </ActionButton>
    </div>
  );

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const renderPageNumbers = () => {
      const pages = [];
      const maxVisible = 5;
      let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
      let endPage = Math.min(totalPages, startPage + maxVisible - 1);

      if (endPage - startPage < maxVisible - 1) {
        startPage = Math.max(1, endPage - maxVisible + 1);
      }

      for (let i = startPage; i <= endPage; i++) {
        pages.push(
          <button
            key={i}
            onClick={() => setCurrentPage(i)}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              i === currentPage
                ? 'bg-[hsl(var(--primary))] text-white'
                : 'bg-[hsl(var(--secondary))] text-[hsl(var(--foreground))] hover:bg-[hsl(var(--primary))]'
            }`}
          >
            {i}
          </button>
        );
      }

      return pages;
    };

    return (
      <div className="flex items-center justify-between mt-6 pt-6 border-t border-[hsl(var(--border))]">
        <div className="text-sm text-[hsl(var(--muted-foreground))]">
          Showing {startIndex + 1}-{endIndex} of {filteredDocuments.length} documents
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(currentPage - 1)}
            disabled={currentPage === 1}
            className="p-2 rounded-md bg-[hsl(var(--secondary))] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[hsl(var(--primary))] transition-colors"
          >
            <ChevronLeftIcon className="w-5 h-5" />
          </button>

          {renderPageNumbers()}

          <button
            onClick={() => setCurrentPage(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="p-2 rounded-md bg-[hsl(var(--secondary))] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[hsl(var(--primary))] transition-colors"
          >
            <ChevronRightIcon className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center p-12">
        <div className="space-y-4">
          <div className="w-12 h-12 border-4 border-[hsl(var(--primary))]/30 border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto"></div>
          <p className="text-[hsl(var(--muted-foreground))] animate-pulse">
            Loading documents...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex justify-center items-center p-12">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
            <FileXIcon className="w-8 h-8 text-destructive" />
          </div>
          <p className="text-destructive font-medium">{error}</p>
        </div>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] p-8">
        <div className="flex flex-col items-center max-w-[450px] text-center space-y-6">
          <div className="w-24 h-24 rounded-full bg-[hsl(var(--muted))] flex items-center justify-center">
            <FileXIcon className="w-12 h-12 text-[hsl(var(--muted-foreground))]" />
          </div>
          <div className="space-y-3">
            <h3 className="text-2xl font-bold text-[hsl(var(--foreground))]">No documents yet</h3>
            <p className="text-[hsl(var(--muted-foreground))] text-lg">
              Add your first document to start building your document store.
            </p>
          </div>
        </div>
        {renderButton()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[hsl(var(--muted-foreground))]" />
        <input
          type="text"
          placeholder="Search documents by name..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
          className="w-full pl-12 pr-4 py-3 border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--card))] text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] transition-all"
        />
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-[hsl(var(--muted-foreground))]">
          {filteredDocuments.length} {filteredDocuments.length === 1 ? 'document' : 'documents'} found
        </p>
      </div>

      {/* Documents List */}
      <div className="space-y-3">
        {currentDocuments.map((doc) => {
          const status = getDocumentStatus(doc);
          const extension = doc.documentName?.split('.').pop()?.toLowerCase() || '';

          return (
            <div
              key={doc.id}
              className="group border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 transition-all hover:shadow-md hover:border-[hsl(var(--primary))]/50"
            >
              <div className="flex items-start gap-4">
                {/* File Icon */}
                <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-lg bg-[hsl(var(--muted))]">
                  {getFileIcon(doc.documentName)}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-[hsl(var(--foreground))] truncate">
                        {doc.documentName}
                      </h3>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-[hsl(var(--muted-foreground))] uppercase font-medium">
                          {extension}
                        </span>
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">•</span>
                        <span className="text-xs text-[hsl(var(--muted-foreground))]">
                          {distanceToNowUTC8(doc.createTime)}
                        </span>
                      </div>
                    </div>

                    {/* Status + Open */}
                    <div className="flex items-center gap-2 shrink-0">
                      {status && (
                        <Tag appearance={getStatusAppearance(status)}>
                          {formatStatusLabel(status)}
                        </Tag>
                      )}
                      <button
                        onClick={() => void handleOpenInTab(doc)}
                        disabled={openingId === doc.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
                        {openingId === doc.id ? "Opening..." : "Open"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {renderPagination()}

      {/* Add document button */}
      {renderButton()}
    </div>
  );
}
