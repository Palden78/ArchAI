"use client";

import { useEffect, useState } from "react";
import { FileIcon, defaultStyles } from "react-file-icon";
import { KnowledgeBaseInterface } from "@/types/knowledge-base";
import { DocumentInterface } from "@/types/knowledge-base";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { ApiError } from "@/helpers/unifiedAPI";
import Link from "next/link";

import { useNotif } from "@/hooks/useNotif";
import { ChevronDoubleRightIcon,
        FolderPlusIcon,
        ArchiveBoxXMarkIcon,
        PencilIcon,
        MagnifyingGlassCircleIcon,
      } from "@heroicons/react/24/solid";
import { ActionButton } from "@/components/custom/customButton";
import { useRouter } from "next/navigation";
import { DocumentPlusIcon } from "@heroicons/react/24/solid";

import { useSidebarStore } from "../../../../zusStores/useSidebarStore";
import { apiService } from "@/helpers/apiService";

export default function KnowledgeBasePage() {
  const [KnowledgeBaseArr, setKnowledgeBases] = useState<KnowledgeBaseInterface[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useNotif();
  const router = useRouter();
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  

  const getAllKnowledgeBases = async () => {
    try {
      //Get all doc stores
      const res = await apiService.documentStore.getAll()
      setKnowledgeBases(res.data);
    } catch (error) {
      console.error("Failed to fetch document stores:", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const deleteKnowledgeBase = async (id: number) => {
    
    if (confirm("Are you sure you want to delete this document store?")===false)
      //User does not want to delete the document store
      return;
    
    try {
      await apiService.documentStore.deleteBYID(id)
      setKnowledgeBases((current) => (
        current.filter((kb) => kb.id !== id)
      ));
      toast({
        title: "Success",
        description: "Document store deleted successfully",
      });
    } catch (error) {
      console.error("Failed to delete document store:", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
    }
  };

  useEffect(() => {
      openSidebar();
    }, [openSidebar]);

  //Fetch all doc stores upon every re render
  useEffect(() => {
    getAllKnowledgeBases();
  }, []);

  // Render a compact document preview card
  const renderDocumentPreview = (doc: DocumentInterface, index: number) => (
    <div
      key={doc.id}
      className="flex flex-col items-center gap-2 p-3 rounded-lg border bg-card hover:bg-accent/50 cursor-pointer transition-colors w-[140px] h-[140px] justify-center shadow-sm hover:shadow-md"
    >
      {/* File Icon */}
      <div className="w-10 h-10 mb-1">
        {(() => {
          // Extract file extension from documentName (e.g., "docA.pdf" -> "pdf")
          const extension = doc.documentName?.split('.').pop()?.toLowerCase() || '';

          // Match extension to appropriate icon
          if (extension === 'pdf') {
            return <FileIcon extension="pdf" {...defaultStyles.pdf} />;
          } else if (['doc', 'docx'].includes(extension)) {
            return <FileIcon extension="docx" {...defaultStyles.docx} />;
          } else if (['txt', 'text'].includes(extension)) {
            return <FileIcon extension="txt" {...defaultStyles.txt} />;
          } else if (['md', 'markdown'].includes(extension)) {
            return <FileIcon extension="md" {...defaultStyles.md} />;
          } else if (['jpg', 'jpeg'].includes(extension)) {
            return <FileIcon extension="jpg" {...defaultStyles.jpg} />;
          } else if (extension === 'png') {
            return <FileIcon extension="png" {...defaultStyles.png} />;
          } else if (extension === 'gif') {
            return <FileIcon extension="gif" {...defaultStyles.gif} />;
          } else if (extension === 'svg') {
            return <FileIcon extension="svg" {...defaultStyles.svg} />;
          } else if (['xls', 'xlsx'].includes(extension)) {
            return <FileIcon extension="xlsx" {...defaultStyles.xlsx} />;
          } else if (['ppt', 'pptx'].includes(extension)) {
            return <FileIcon extension="pptx" {...defaultStyles.pptx} />;
          } else if (['zip', 'rar', '7z', 'tar', 'gz'].includes(extension)) {
            return <FileIcon extension="zip" {...defaultStyles.zip} />;
          } else {
            // Default icon for unknown extensions
            return (
              <FileIcon
                extension={extension}
                color="#E2E8F0"
                labelColor="#94A3B8"
              />
            );
          }
        })()}
      </div>

      {/* Document Name */}
      <div className="text-sm font-medium text-center max-w-[120px]">
        <div className="line-clamp-2 overflow-hidden text-ellipsis">
          {doc.documentName}
        </div>
      </div>

      {/* Upload Date */}
      <span className="text-xs text-muted-foreground">
        {new Date(doc.createTime).toLocaleDateString()}
      </span>
    </div>
  );

  // Render document grid with better pagination
  const renderDocumentGrid = (kb: KnowledgeBaseInterface) => {
    const MAX_PREVIEW_DOCS = 8;
    const documentsToShow = kb.documents.slice(0, MAX_PREVIEW_DOCS);
    const remainingCount = kb.documents.length - MAX_PREVIEW_DOCS;

    return (
      <div className="col-span-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2 bg-[hsl(var(--documentStoreTitle))] px-4 py-2 rounded-md">
            <span>Documents in {kb.name}</span>
            <span className="text-sm font-normal">📚</span>
          </h2>
          <Link
            href={`/workspace/document-store/${kb.id}`}
            className="text-sm text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
          >
            View all {kb.documents.length} documents
            <ChevronDoubleRightIcon className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex flex-wrap gap-3 max-h-[320px] overflow-y-auto p-2 bg-[hsl(var(--card))] rounded-lg border border-[hsl(var(--border))]">
          {documentsToShow.map((doc, index) => renderDocumentPreview(doc, index))}

          {remainingCount > 0 && (
            <Link
              href={`/workspace/document-store/${kb.id}`}
              className="flex flex-col items-center justify-center p-4 rounded-lg border-2 border-dashed border-[hsl(var(--border))] hover:border-[hsl(var(--primary))] hover:bg-accent/50 cursor-pointer transition-all w-[140px] h-[140px]"
            >
              <div className="w-10 h-10 mb-2 flex items-center justify-center rounded-full bg-[hsl(var(--secondary))]">
                <span className="text-lg font-bold text-[hsl(var(--foreground))]">+{remainingCount}</span>
              </div>
              <span className="text-xs font-medium text-center text-[hsl(var(--muted-foreground))]">
                more documents
              </span>
            </Link>
          )}
        </div>
      </div>
    );
  };

  // Render empty state when no documents
  const renderNoDocuments = (kb: KnowledgeBaseInterface) => (
    <div className="col-span-2 flex flex-col items-center justify-center border-2 border-dashed border-[hsl(var(--border))] rounded-lg py-12 px-6 bg-[hsl(var(--card))]">
      <div className="mb-6 text-center">
        <div className="text-5xl mb-4">📑</div>
        <h3 className="text-xl font-bold text-[hsl(var(--foreground))]">
          No documents in {kb.name}
        </h3>
        <p className="text-muted-foreground mt-2">
          Add documents to start building your document store
        </p>
      </div>

      <ActionButton
        onClick={() => router.push(`/workspace/document-store/${kb.id}/add`)}
        className="bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))]/90 text-white"
      >
        <DocumentPlusIcon className="w-4 h-4 mr-2" />
        Add Documents
      </ActionButton>
    </div>
  );

  // Main document store card component
  const KnowledgeBaseDescriptionCard = (kb: KnowledgeBaseInterface) => (
    <div key={kb.id} className="rounded-lg border bg-card shadow-sm hover:shadow-md transition-shadow">
      {/* Card Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b bg-[hsl(var(--card))] rounded-t-lg">
        <div>
          <h2 className="text-2xl font-bold text-[hsl(var(--foreground))]">{kb.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {kb.description || "No description provided"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {kb.documents.length} {kb.documents.length === 1 ? "document" : "documents"}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-6 grid grid-cols-3 gap-6">
        {/* Left Column - Document Grid */}
        {kb.documents.length > 0 ? renderDocumentGrid(kb) : renderNoDocuments(kb)}

        {/* Right Column - Details & Actions */}
        <div className="flex flex-col gap-4">
          {/* Details Section */}
          <div className="flex-1 bg-[hsl(var(--muted))] rounded-lg p-4">
            <h3 className="text-sm font-bold text-[hsl(var(--muted-foreground))] uppercase tracking-wide mb-3">
              Details
            </h3>
            <div className="space-y-3">
              <div>
                <p className="text-xs text-muted-foreground">Name</p>
                <p className="text-sm font-medium text-[hsl(var(--foreground))]">{kb.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Description</p>
                <p className="text-sm text-muted-foreground">
                  {kb.description || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Documents</p>
                <p className="text-sm font-medium text-[hsl(var(--foreground))]">
                  {kb.documents.length}
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons Section */}
          <div className="grid grid-cols-4 gap-2">
            {/* View Document Store */}
            <div className="relative group">
              <Link
                href={`/workspace/document-store/${kb.id}`}
                className="flex flex-col items-center justify-center w-full h-16 rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--primary))] transition-colors"
              >
                <PencilIcon className="w-5 h-5 text-[hsl(var(--foreground))] group-hover:text-white" />
                <span className="text-xs mt-1 text-[hsl(var(--muted-foreground))] group-hover:text-white">
                  View
                </span>
              </Link>
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                View Document Store
              </span>
            </div>

            {/* Add Documents */}
            <div className="relative group">
              <Link
                href={`/workspace/document-store/${kb.id}/add`}
                className="flex flex-col items-center justify-center w-full h-16 rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--primary))] transition-colors"
              >
                <DocumentPlusIcon className="w-5 h-5 text-[hsl(var(--foreground))] group-hover:text-white" />
                <span className="text-xs mt-1 text-[hsl(var(--muted-foreground))] group-hover:text-white">
                  Add
                </span>
              </Link>
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                Add Documents
              </span>
            </div>

            {/* Search Document Store */}
            <div className="relative group">
              <Link
                href={`/workspace/document-store/${kb.id}/search`}
                className="flex flex-col items-center justify-center w-full h-16 rounded-lg bg-[hsl(var(--secondary))] hover:bg-[hsl(var(--primary))] transition-colors"
              >
                <MagnifyingGlassCircleIcon className="w-5 h-5 text-[hsl(var(--foreground))] group-hover:text-white" />
                <span className="text-xs mt-1 text-[hsl(var(--muted-foreground))] group-hover:text-white">
                  Search
                </span>
              </Link>
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                Search Document Store
              </span>
            </div>

            {/* Delete Document Store */}
            <div className="relative group">
              <button
                onClick={() => deleteKnowledgeBase(kb.id)}
                className="flex flex-col items-center justify-center w-full h-16 rounded-lg bg-destructive/10 hover:bg-destructive/20 transition-colors"
              >
                <ArchiveBoxXMarkIcon className="w-5 h-5 text-destructive" />
                <span className="text-xs mt-1 text-destructive">
                  Delete
                </span>
              </button>
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block bg-gray-800 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                Delete Document Store
              </span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );

  return (
    <UserWorkspaceLayout>
      <div className="space-y-6 p-1">
        <div className=" ">
          <h1 className="text-3xl font-bold tracking-tight place-self-center">
                View your Document Stores 📜
          </h1>
        </div>

        <div className="grid  gap-6">
          {KnowledgeBaseArr.length > 0 ? (
            KnowledgeBaseArr.map(KnowledgeBaseDescriptionCard)
          ) : !loading ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                No Document stores found. Create one to get started.
              </p>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <div className="space-y-4">
                <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto"></div>
                <p className="text-muted-foreground animate-pulse">
                  Loading Document stores...
                </p>
              </div>
            </div>
          )}
        </div>

         <div className="fixed bottom-10 right-8 z-50">
            <ActionButton
              onClick={() =>
                router.push(`/workspace/document-store/new`)
              }
            >
              <FolderPlusIcon className="w-4 h-4 mr-2" />
              Create new document store
            </ActionButton>
          </div>
      
      </div>
    </UserWorkspaceLayout>
  );
}
