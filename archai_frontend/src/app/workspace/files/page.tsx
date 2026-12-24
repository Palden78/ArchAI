"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useSidebarStore } from "../../../../zusStores/useSidebarStore";
import { apiService } from "@/helpers/apiService";
import { ApiError } from "@/helpers/unifiedAPI";
import { useNotif } from "@/hooks/useNotif";
import { API_ROUTES } from "@/helpers/apiRoutes";
import {
  ArrowPathIcon,
  DocumentTextIcon,
  XCircleIcon,
  MagnifyingGlassIcon,
  ArrowTopRightOnSquareIcon,
  PlayIcon,
  FolderIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/solid";
import { FileIcon, defaultStyles } from "react-file-icon";
import { Tag } from "@/components/custom/tag";

type BucketDocument = {
  id: number;
  document_name: string;
  embedding_status: string;
  collection_name: string;
};

type DeleteDocumentsResponse = {
  requestedDocumentIds: number[];
  missingDocumentIds: number[];
  deletedDocuments: Array<{ documentId: number; documentName: string }>;
  failedDocuments: Array<{ documentId: number; documentName?: string; reason: string }>;
};

function normalizeStatus(status: string): string {
  return (status || "").trim().toLowerCase().replace(/[_\s]+/g, " ");
}

function formatStatusLabel(status: string): string {
  return normalizeStatus(status)
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getStatusAppearance(status: string): "primary" | "secondary" | "warning" | "outline" {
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
}

function getFileIcon(fileName: string) {
  const ext = (fileName || "").split(".").pop()?.toLowerCase() || "";
  const map: Record<string, React.ReactNode> = {
    pdf: <FileIcon extension="pdf" {...defaultStyles.pdf} />,
    doc: <FileIcon extension="docx" {...defaultStyles.docx} />,
    docx: <FileIcon extension="docx" {...defaultStyles.docx} />,
    txt: <FileIcon extension="txt" {...defaultStyles.txt} />,
    md: <FileIcon extension="md" {...defaultStyles.md} />,
    jpg: <FileIcon extension="jpg" {...defaultStyles.jpg} />,
    jpeg: <FileIcon extension="jpg" {...defaultStyles.jpg} />,
    png: <FileIcon extension="png" {...defaultStyles.png} />,
    gif: <FileIcon extension="gif" {...defaultStyles.gif} />,
    svg: <FileIcon extension="svg" {...defaultStyles.svg} />,
    xls: <FileIcon extension="xlsx" {...defaultStyles.xlsx} />,
    xlsx: <FileIcon extension="xlsx" {...defaultStyles.xlsx} />,
    ppt: <FileIcon extension="pptx" {...defaultStyles.pptx} />,
    pptx: <FileIcon extension="pptx" {...defaultStyles.pptx} />,
    zip: <FileIcon extension="zip" {...defaultStyles.zip} />,
    rar: <FileIcon extension="zip" {...defaultStyles.zip} />,
  };
  return map[ext] ?? <FileIcon extension={ext} color="#E2E8F0" labelColor="#94A3B8" />;
}

function StatusBadge({ status }: { status: string }) {
  const label = formatStatusLabel(status);
  return (
    <Tag appearance={getStatusAppearance(status)}>
      {label}
    </Tag>
  );
}

export default function ManageFilesPage() {
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  const { toast } = useNotif();
  const toastRef = useRef(toast);

  const [documents, setDocuments] = useState<BucketDocument[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isReprocessing, setIsReprocessing] = useState(false);
  const [openingId, setOpeningId] = useState<number | null>(null);

  // Collection collapse state: collection_name → collapsed
  const [collapsedCollections, setCollapsedCollections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const loadDocuments = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const res = await apiService.bucket.list_all();
      const nextDocuments = Array.isArray(res.data) ? res.data : [];
      setDocuments(nextDocuments);
      setSelectedIds((current) =>
        current.filter((id) => nextDocuments.some((doc: BucketDocument) => doc.id === id))
      );
    } catch (error) {
      if (!silent) {
        console.error("Failed to load documents:", error);
        toastRef.current({
          title: "Error",
          description: error instanceof ApiError ? error.message : "Failed to load documents",
          variant: "destructive",
        });
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    openSidebar();
  }, [openSidebar]);

  useEffect(() => {
    void loadDocuments();
  }, []);

  // Silent polling — refreshes data without flickering
  useEffect(() => {
    const interval = setInterval(() => { void loadDocuments(true); }, 5000);
    return () => clearInterval(interval);
  }, [loadDocuments]);

  const filteredDocuments = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return documents;
    return documents.filter(
      (doc) =>
        doc.document_name.toLowerCase().includes(keyword) ||
        doc.id.toString().includes(keyword)
    );
  }, [documents, search]);

  // Group filtered documents by collection_name
  const groupedDocuments = useMemo(() => {
    const groups: Record<string, BucketDocument[]> = {};
    for (const doc of filteredDocuments) {
      const collection = doc.collection_name || "Uncategorized";
      if (!groups[collection]) groups[collection] = [];
      groups[collection].push(doc);
    }
    for (const docs of Object.values(groups)) {
      docs.sort((a, b) => a.document_name.localeCompare(b.document_name));
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredDocuments]);

  const selectedDocs = useMemo(
    () => documents.filter((d) => selectedIds.includes(d.id)),
    [documents, selectedIds]
  );

  const selectedCount = selectedIds.length;
  const allVisibleSelected =
    filteredDocuments.length > 0 &&
    filteredDocuments.every((doc) => selectedIds.includes(doc.id));

  const hasProcessable = useMemo(
    () => selectedDocs.some((d) => {
      const k = normalizeStatus(d.embedding_status);
      return k !== "processing" && k !== "completed";
    }),
    [selectedDocs]
  );

  const hasReprocessable = useMemo(
    () => selectedDocs.some((d) => {
      const k = normalizeStatus(d.embedding_status);
      return k === "completed" || k === "failed";
    }),
    [selectedDocs]
  );

  const toggleSelection = useCallback((documentId: number) => {
    setSelectedIds((current) =>
      current.includes(documentId)
        ? current.filter((id) => id !== documentId)
        : [...current, documentId]
    );
  }, []);

  const toggleSelectAllVisible = useCallback(() => {
    setSelectedIds((current) => {
      if (allVisibleSelected) {
        return current.filter((id) => !filteredDocuments.some((doc) => doc.id === id));
      }
      const next = new Set(current);
      for (const doc of filteredDocuments) {
        next.add(doc.id);
      }
      return Array.from(next);
    });
  }, [allVisibleSelected, filteredDocuments]);

  const toggleCollection = useCallback((collection: string) => {
    setCollapsedCollections((prev) => ({ ...prev, [collection]: !prev[collection] }));
  }, []);

  const handleDelete = useCallback(async () => {
    if (selectedIds.length === 0 || isDeleting) return;
    const confirmed = window.confirm(
      `Delete ${selectedIds.length} selected file${selectedIds.length > 1 ? "s" : ""}? This will remove vectors, object storage, mappings, and metadata.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      const response = await apiService.bucket.deleteDocuments({ documentIds: selectedIds });
      const result = response.data as DeleteDocumentsResponse;
      const deletedIds = new Set((result?.deletedDocuments || []).map((item) => item.documentId));
      setDocuments((current) => current.filter((doc) => !deletedIds.has(doc.id)));
      setSelectedIds((current) => current.filter((id) => !deletedIds.has(id)));

      const failedCount = result?.failedDocuments?.length || 0;
      const deletedCount = result?.deletedDocuments?.length || 0;
      toast({
        title: failedCount > 0 ? "Deletion completed with issues" : "Files deleted",
        description:
          failedCount > 0
            ? `${deletedCount} file(s) deleted, ${failedCount} failed.`
            : `${deletedCount} file(s) deleted successfully.`,
        variant: failedCount > 0 ? "destructive" : "default",
      });
      if (failedCount > 0) await loadDocuments(true);
    } catch (error) {
      console.error("Failed to delete documents:", error);
      toast({
        title: "Delete failed",
        description: error instanceof ApiError ? error.message : "Failed to delete selected files",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  }, [isDeleting, loadDocuments, selectedIds, toast]);

  const handleProcess = useCallback(async () => {
    if (selectedIds.length === 0 || isProcessing) return;
    setIsProcessing(true);
    try {
      await apiService.bucket.processDocuments({ documentIds: selectedIds });
      toast({ title: "Processing started", description: `${selectedIds.length} file(s) queued for embedding.` });
      setSelectedIds([]);
      await loadDocuments(true);
    } catch (error) {
      console.error("Failed to process documents:", error);
      toast({
        title: "Process failed",
        description: error instanceof ApiError ? error.message : "Failed to start processing",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, loadDocuments, selectedIds, toast]);

  const handleReprocess = useCallback(async () => {
    if (selectedIds.length === 0 || isReprocessing) return;
    const confirmed = window.confirm(
      `Reprocess ${selectedIds.length} selected file${selectedIds.length > 1 ? "s" : ""}? Old vectors will be deleted and re-embedded.`
    );
    if (!confirmed) return;

    setIsReprocessing(true);
    try {
      await apiService.bucket.reprocessDocuments({ documentIds: selectedIds });
      toast({ title: "Reprocessing started", description: `${selectedIds.length} file(s) queued for re-embedding.` });
      setSelectedIds([]);
      await loadDocuments(true);
    } catch (error) {
      console.error("Failed to reprocess documents:", error);
      toast({
        title: "Reprocess failed",
        description: error instanceof ApiError ? error.message : "Failed to start reprocessing",
        variant: "destructive",
      });
    } finally {
      setIsReprocessing(false);
    }
  }, [isReprocessing, loadDocuments, selectedIds, toast]);

  const handleOpenInTab = useCallback(async (document: BucketDocument) => {
    setOpeningId(document.id);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") || "" : "";
      const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:23330";
      const url = `${apiBaseUrl}${API_ROUTES.BUCKET_DOWNLOAD_DOCUMENT}?documentId=${document.id}`;
      const response = await fetch(url, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (!response.ok) throw new Error("Failed to open file");
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      window.open(objectUrl, "_blank");
      setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    } catch (error) {
      console.error("Failed to open document:", error);
      toast({
        title: "Open failed",
        description: error instanceof Error ? error.message : "Failed to open file",
        variant: "destructive",
      });
    } finally {
      setOpeningId(null);
    }
  }, [toast]);

  const stats = useMemo(() => {
    const completed = documents.filter((d) => normalizeStatus(d.embedding_status) === "completed").length;
    const processing = documents.filter((d) => normalizeStatus(d.embedding_status) === "processing").length;
    const failed = documents.filter((d) => normalizeStatus(d.embedding_status) === "failed").length;
    const pending = documents.filter((d) => normalizeStatus(d.embedding_status) === "pending").length;
    return { completed, processing, failed, pending };
  }, [documents]);

  return (
    <UserWorkspaceLayout>
      <div className="mx-auto max-w-6xl space-y-6 p-1">
        {/* Header */}
        <section className="border bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-2">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary/80">File Control</p>
              <h1 className="text-3xl font-bold tracking-tight">Manage Uploaded Files</h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Review document status, select files for batch processing, reprocessing, or deletion.
              </p>
            </div>

          </div>

          {/* Status summary bar */}
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <StatusBadge status="completed" /> <span className="mr-1">{stats.completed}</span>
            <StatusBadge status="processing" /> <span className="mr-1">{stats.processing}</span>
            <StatusBadge status="failed" /> <span className="mr-1">{stats.failed}</span>
            <StatusBadge status="pending" /> <span>{stats.pending}</span>
          </div>
        </section>

        {/* Toolbar */}
        <section className="border bg-card shadow-sm">
          <div className="border-b p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:w-52">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="w-full rounded-lg border bg-background py-2 pl-8 pr-3 text-sm outline-none transition focus:border-primary"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={toggleSelectAllVisible}
                  disabled={filteredDocuments.length === 0}
                  className="rounded-lg border px-2.5 py-2 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {allVisibleSelected ? "Deselect" : "Select all"}
                </button>
                <button
                  onClick={() => setSelectedIds([])}
                  disabled={selectedCount === 0}
                  className="rounded-lg border px-2.5 py-2 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  onClick={() => setCollapsedCollections({})}
                  className="rounded-lg border px-2.5 py-2 text-sm font-medium transition hover:bg-accent"
                  title="Expand all collections"
                >
                  <ChevronDownIcon className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    for (const [k] of groupedDocuments) all[k] = true;
                    setCollapsedCollections(all);
                  }}
                  className="rounded-lg border px-2.5 py-2 text-sm font-medium transition hover:bg-accent"
                  title="Collapse all collections"
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </button>
                <button
                  onClick={() => loadDocuments(false)}
                  disabled={isLoading}
                  className="rounded-lg border p-2 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                  title="Refresh"
                >
                  <ArrowPathIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                </button>
                <span className="w-px h-5 bg-border mx-1" />
                <button
                  onClick={handleProcess}
                  disabled={selectedCount === 0 || !hasProcessable || isProcessing}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <PlayIcon className="h-4 w-4" />
                  {isProcessing ? "..." : "Process"}
                </button>
                <button
                  onClick={handleReprocess}
                  disabled={selectedCount === 0 || !hasReprocessable || isReprocessing}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArrowPathIcon className="h-4 w-4" />
                  {isReprocessing ? "..." : "Reprocess"}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={selectedCount === 0 || isDeleting}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircleIcon className="h-4 w-4" />
                  {isDeleting ? "..." : "Delete"}
                </button>
              </div>
            </div>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Loading files...</div>
          ) : filteredDocuments.length === 0 ? (
            <div className="p-10 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <DocumentTextIcon className="h-7 w-7 text-primary" />
              </div>
              <h2 className="text-lg font-semibold">No files found</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {documents.length === 0
                  ? "Upload documents first to manage them here."
                  : "Try a different search keyword."}
              </p>
            </div>
          ) : (
            <div>
              <table className="w-full table-fixed divide-y">
                <colgroup>
                  <col className="w-10" />
                  <col />
                  <col className="w-24" />
                  <col className="w-14" />
                  <col className="w-24" />
                </colgroup>
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        className="h-4 w-4 rounded border-border"
                        aria-label="Select all visible files"
                      />
                    </th>
                    <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">File</th>
                    <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</th>
                    <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">ID</th>
                    <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedDocuments.map(([collection, docs]) => {
                    const isCollapsed = collapsedCollections[collection] ?? false;
                    const allInGroupSelected = docs.every((d) => selectedIds.includes(d.id));
                    const someInGroupSelected = docs.some((d) => selectedIds.includes(d.id));

                    return (
                      <Fragment key={collection}>
                        {/* Collection header */}
                        <tr
                          className="cursor-pointer bg-muted/20 hover:bg-muted/40 transition-colors"
                          onClick={() => toggleCollection(collection)}
                        >
                          <td className="px-3 py-2.5 align-middle">
                            <input
                              type="checkbox"
                              checked={allInGroupSelected}
                              ref={(el) => { if (el) el.indeterminate = someInGroupSelected && !allInGroupSelected; }}
                              onChange={(e) => {
                                e.stopPropagation();
                                if (allInGroupSelected) {
                                  setSelectedIds((prev) => prev.filter((id) => !docs.some((d) => d.id === id)));
                                } else {
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev);
                                    for (const d of docs) next.add(d.id);
                                    return Array.from(next);
                                  });
                                }
                              }}
                              className="h-4 w-4 rounded border-border"
                              aria-label={`Toggle collection ${collection}`}
                            />
                          </td>
                          <td className="px-3 py-2.5 align-middle" colSpan={4}>
                            <div className="flex items-center gap-2">
                              {isCollapsed ? (
                                <ChevronRightIcon className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDownIcon className="h-4 w-4 text-muted-foreground" />
                              )}
                              <FolderIcon className="h-4 w-4 text-amber-500" />
                              <span className="text-sm font-semibold">{collection}</span>
                              <span className="text-sm text-muted-foreground">({docs.length})</span>
                            </div>
                          </td>
                        </tr>

                        {/* Collection rows */}
                        {!isCollapsed &&
                          docs.map((doc) => {
                            const isSelected = selectedIds.includes(doc.id);
                            return (
                              <tr
                                key={doc.id}
                                className={isSelected ? "bg-primary/5" : "bg-card"}
                              >
                                <td className="px-3 py-2.5 align-middle">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleSelection(doc.id)}
                                    className="h-4 w-4 rounded border-border"
                                    aria-label={`Select file ${doc.document_name}`}
                                  />
                                </td>
                                <td className="px-3 py-2.5 min-w-0">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="shrink-0 w-4 h-4 flex items-center justify-center">
                                      {getFileIcon(doc.document_name)}
                                    </div>
                                    <div className="min-w-0" title={doc.document_name}>
                                      <p className="truncate text-sm font-medium text-foreground">
                                        {doc.document_name}
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 align-middle">
                                  <StatusBadge status={doc.embedding_status} />
                                </td>
                                <td className="px-3 py-2.5 align-middle text-sm text-muted-foreground">#{doc.id}</td>
                                <td className="px-3 py-2.5 align-middle">
                                  <button
                                    onClick={() => void handleOpenInTab(doc)}
                                    disabled={openingId === doc.id}
                                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                                    {openingId === doc.id ? "Opening..." : "Open"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </UserWorkspaceLayout>
  );
}
