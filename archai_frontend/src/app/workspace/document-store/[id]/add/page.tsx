"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useSidebarStore } from "../../../../../../zusStores/useSidebarStore";
import { useEffect } from "react";
import { apiService } from "@/helpers/apiService";
import { useNotif } from "@/hooks/useNotif";
import { CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import { ActionButton } from "@/components/custom/customButton";

interface BucketDocument {
  id: number;
  document_name: string;
}

export default function ImportDocumentsPage() {
  const { id } = useParams() as { id: string };
  const kB_ID = parseInt(id, 10);
  const router = useRouter();
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  const { toast } = useNotif();

  // State for documents and selection
  const [documents, setDocuments] = useState<BucketDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDocuments, setSelectedDocuments] = useState<Set<number>>(new Set());

  // State for existing documents in the document store
  const [existingDocIds, setExistingDocIds] = useState<Set<number>>(new Set());

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(50); // Show 50 documents per page

  // Search state
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    openSidebar();
    fetchDocuments();
    fetchExistingDocuments();
  }, [openSidebar]);

  // Fetch all documents from bucket
  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await apiService.bucket.list_all();
      if (response.data) {
        setDocuments(response.data);
      } else {
        toast({
          title: "Error",
          description: "Failed to fetch documents",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error fetching documents:", error);
      toast({
        title: "Error",
        description: "Failed to load documents",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch documents already in this document store
  const fetchExistingDocuments = async () => {
    try {
      const response = await apiService.documentStore.getById(kB_ID);
      if (response.data?.documents) {
        const existingIds = new Set<number>(response.data.documents.map((doc: any) => doc.id));
        setExistingDocIds(existingIds);
      }
    } catch (error) {
      console.error("Error fetching existing documents:", error);
      // Don't show error toast, just silently fail
    }
  };

  // Toggle document selection
  const toggleDocumentSelection = (docId: number) => {
    // Prevent selecting documents that are already in the store
    if (existingDocIds.has(docId)) {
      toast({
        title: "Already Added",
        description: "This document is already in the document store",
      });
      return;
    }

    const newSelected = new Set(selectedDocuments);
    if (newSelected.has(docId)) {
      newSelected.delete(docId);
    } else {
      newSelected.add(docId);
    }
    setSelectedDocuments(newSelected);
  };

  // Select all documents on current page (excluding already added)
  const selectAllOnPage = () => {
    const newSelected = new Set(selectedDocuments);
    filteredDocuments.slice(startIndex, endIndex).forEach((doc) => {
      if (!existingDocIds.has(doc.id)) {
        newSelected.add(doc.id);
      }
    });
    setSelectedDocuments(newSelected);
  };

  // Deselect all documents on current page
  const deselectAllOnPage = () => {
    const newSelected = new Set(selectedDocuments);
    filteredDocuments.slice(startIndex, endIndex).forEach((doc) => {
      newSelected.delete(doc.id);
    });
    setSelectedDocuments(newSelected);
  };

  // Filter documents based on search query
  const filteredDocuments = documents.filter((doc) =>
    doc.document_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Pagination calculations
  const totalPages = Math.ceil(filteredDocuments.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredDocuments.length);
  const currentDocuments = filteredDocuments.slice(startIndex, endIndex);

  // Check if all selectable documents on current page are selected
  const areAllOnPageSelected = currentDocuments
    .filter(doc => !existingDocIds.has(doc.id))
    .every((doc) => selectedDocuments.has(doc.id));

  // Handle add documents to document store
  const handleAddDocuments = async () => {
    if (selectedDocuments.size === 0) {
      toast({
        title: "No Documents Selected",
        description: "Please select at least one document to add.",
        variant: "destructive",
      });
      return;
    }

    try {
      const response = await apiService.documentStore.addDocuments({
        documentStoreId: kB_ID,
        documentsIds: Array.from(selectedDocuments),
      });

      if (response.data || response.message) {
        toast({
          title: "Success",
          description: `${selectedDocuments.size} document(s) added to document store`,
        });
        router.push(`/workspace/document-store/${kB_ID}`);
      } else {
        throw new Error("Failed to add documents");
      }
    } catch (error) {
      console.error("Error adding documents:", error);
      toast({
        title: "Error",
        description: "Failed to add documents to document store",
        variant: "destructive",
      });
    }
  };

  // Handle page change
  const goToPage = (page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  };

  // Render page numbers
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
          onClick={() => goToPage(i)}
          className={`px-3 py-1 rounded-md ${
            i === currentPage
              ? "bg-[hsl(var(--primary))] text-white"
              : "bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--primary))]"
          }`}
        >
          {i}
        </button>
      );
    }

    return pages;
  };

  return (
    <UserWorkspaceLayout>
      <div className="max-w-6xl mx-auto mt-8 p-6">
        <h1 className="text-2xl font-bold mb-2 place-self-center">
          Add Documents to Document Store #{kB_ID}
        </h1>
        <p className="text-[hsl(var(--muted-foreground))] mb-6">
          Select documents from your uploaded files to add to this document store
        </p>

        {/* Search Bar */}
        <div className="mb-6">
          <input
            type="text"
            placeholder="Search documents by name..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1); // Reset to first page on search
            }}
            className="w-full px-4 py-2 border border-[hsl(var(--border))] rounded-md bg-[hsl(var(--card))] text-[hsl(var(--foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
          />
        </div>

        {/* Selection Controls */}
        <div className="mb-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button
              onClick={areAllOnPageSelected ? deselectAllOnPage : selectAllOnPage}
              className="text-sm text-[hsl(var(--primary))] hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={currentDocuments.every(doc => existingDocIds.has(doc.id))}
            >
              {areAllOnPageSelected
                ? "Deselect all on page"
                : `Select all on page (${currentDocuments.filter(doc => !existingDocIds.has(doc.id)).length} available)`}
            </button>
            <span className="text-sm text-[hsl(var(--muted-foreground))]">
              {selectedDocuments.size} document(s) selected
            </span>
          </div>
          {existingDocIds.size > 0 && (
            <span className="text-sm text-[hsl(var(--muted-foreground))]">
              {existingDocIds.size} document(s) already in store
            </span>
          )}
        </div>

        {/* Documents Grid */}
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[hsl(var(--primary))] mx-auto"></div>
            <p className="mt-4 text-[hsl(var(--muted-foreground))]">Loading documents...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="text-center py-12 bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))]">
            <p className="text-[hsl(var(--muted-foreground))]">
              {searchQuery ? "No documents match your search" : "No documents available"}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              {currentDocuments.map((doc) => {
                const isAlreadyAdded = existingDocIds.has(doc.id);
                const isSelected = selectedDocuments.has(doc.id);

                return (
                  <div
                    key={doc.id}
                    onClick={() => !isAlreadyAdded && toggleDocumentSelection(doc.id)}
                    className={`relative p-4 rounded-lg border-2 transition-all duration-200 ${
                      isAlreadyAdded
                        ? "border-[hsl(var(--border))] bg-[hsl(var(--muted))] cursor-not-allowed opacity-60"
                        : isSelected
                          ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]/10 cursor-pointer hover:border-[hsl(var(--primary))]/50"
                          : "border-[hsl(var(--border))] bg-[hsl(var(--card))] cursor-pointer hover:border-[hsl(var(--primary))]/50"
                    }`}
                  >
                    {isAlreadyAdded && (
                      <div className="absolute top-2 right-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[hsl(var(--primary))] text-white text-xs font-medium">
                          <CheckCircleIcon className="w-3 h-3" />
                          Already added
                        </span>
                      </div>
                    )}
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-[hsl(var(--foreground))] truncate">
                          {doc.document_name}
                        </p>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                          ID: {doc.id}
                        </p>
                      </div>
                      {!isAlreadyAdded && (
                        <div
                          className={`ml-2 w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                            isSelected
                              ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))]"
                              : "border-[hsl(var(--border))]"
                          }`}
                        >
                          {isSelected && (
                            <CheckCircleIcon className="w-4 h-4 text-white" />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="p-2 rounded-md bg-[hsl(var(--secondary))] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[hsl(var(--primary))]"
                >
                  <ChevronLeftIcon className="w-5 h-5" />
                </button>

                {renderPageNumbers()}

                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-md bg-[hsl(var(--secondary))] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[hsl(var(--primary))]"
                >
                  <ChevronRightIcon className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Pagination info */}
            <div className="text-center mt-4 text-sm text-[hsl(var(--muted-foreground))]">
              Showing {startIndex + 1}-{endIndex} of {filteredDocuments.length} documents
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div className="mt-8 flex justify-end gap-4">
          <ActionButton
            onClick={() => router.back()}
            className="px-6 py-2 bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:bg-[hsl(var(--secondary))]"
          >
            Cancel
          </ActionButton>
          <ActionButton
            onClick={handleAddDocuments}
            disabled={selectedDocuments.size === 0 || loading}
            className={`px-6 py-2 ${
              selectedDocuments.size === 0 || loading
                ? "bg-[hsl(var(--muted))] cursor-not-allowed"
                : "bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))]/90"
            } text-white`}
          >
            {loading ? "Loading..." : `Add ${selectedDocuments.size} Document(s)`}
          </ActionButton>
        </div>
      </div>
    </UserWorkspaceLayout>
  );
}
