"use client";

import { useParams, useRouter } from "next/navigation";
import {  useState } from "react";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useSidebarStore } from "../../../../../../zusStores/useSidebarStore";
import { useEffect } from "react";
import { apiService } from "@/helpers/apiService";
import { useNotif } from "@/hooks/useNotif";
import { CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import { ActionButton } from "@/components/custom/customButton";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { FileIcon, defaultStyles } from "react-file-icon";



export default function ImportDocumentsPage() {
  const { id } = useParams() as { id: string };
  const kB_ID = parseInt(id, 10);
  const router = useRouter();
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  const { toast } = useNotif();

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [k, setK] = useState(4); // Number of results to return
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Document store data - used to map document IDs to names
  const [storeDocuments, setStoreDocuments] = useState<any[]>([]);

  useEffect(() => {
    openSidebar();
    // Fetch document store data to get document names
    const fetchStoreDocs = async () => {
      try {
        const response = await apiService.documentStore.getById(kB_ID);
        setStoreDocuments(response.data.documents || []);
      } catch (error) {
        console.error("Failed to fetch document store:", error);
      }
    };
    fetchStoreDocs();
  }, [kB_ID]);

  // Handle search
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Empty Query",
        description: "Please enter a search query",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    setHasSearched(true);

    try {
      const response = await apiService.documentStore.search({
        documentStoreId: kB_ID,
        query: searchQuery,
        k: k
      });

      if (response.data) {
        setSearchResults(response.data.matches || []);

        if (response.data.matches?.length === 0) {
          toast({
            title: "No Results",
            description: "No matches found for your query",
          });
        } else {
          toast({
            title: "Search Complete",
            description: `Found ${response.data.matches.length} matches`,
          });
        }
      } else {
        throw new Error(response.message || "Search failed");
      }
    } catch (error) {
      console.error("Search error:", error);
      toast({
        title: "Search Failed",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Handle Enter key press
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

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

    return <FileIcon extension={extension} color="#E2E8F0" labelColor="#94A3B8" />;
  };

  return (
    <UserWorkspaceLayout>
      <div className="max-w-6xl mx-auto mt-8 p-6">
        <h1 className="text-2xl font-bold mb-2 place-self-center">
          Search Documents in Store #{kB_ID} 🔍
        </h1>
        <p className="text-[hsl(var(--muted-foreground))] mb-6">
          Perform semantic search across all documents in this document store
        </p>

        {/* Search Bar Section */}
        <div className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-xl p-6 mb-6">
          {/* Search Input */}
          <div className="flex gap-3 mb-4">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[hsl(var(--muted-foreground))]" />
              <input
                type="text"
                placeholder="Enter your search query..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                className="w-full pl-12 pr-4 py-3 border border-[hsl(var(--border))] rounded-lg bg-[hsl(var(--background))] text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] transition-all"
              />
            </div>

            <ActionButton
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="px-6 py-3 bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))]/90 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSearching ? "Searching..." : "Search"}
            </ActionButton>
          </div>

          {/* K Slider */}
          <div className="flex items-center gap-4">
            <label className="text-sm font-medium text-[hsl(var(--foreground))]">
              Number of results: <span className="text-[hsl(var(--primary))] font-bold">{k}</span>
            </label>
            <input
              type="range"
              min="1"
              max="20"
              value={k}
              onChange={(e) => setK(parseInt(e.target.value))}
              className="flex-1 h-2 bg-[hsl(var(--secondary))] rounded-lg appearance-none cursor-pointer"
            />
            <span className="text-xs text-[hsl(var(--muted-foreground))]">(1-20)</span>
          </div>
        </div>

        {/* Loading State */}
        {isSearching && (
          <div className="flex justify-center items-center py-12">
            <div className="space-y-4">
              <div className="w-12 h-12 border-4 border-[hsl(var(--primary))]/30 border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto"></div>
              <p className="text-[hsl(var(--muted-foreground))] animate-pulse">
                Searching documents...
              </p>
            </div>
          </div>
        )}

        {/* Results Section */}
        {!isSearching && hasSearched && (
          <div className="space-y-4">
            {/* Results Count */}
            {searchResults.length > 0 && (
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[hsl(var(--foreground))]">
                  {searchResults.length} {searchResults.length === 1 ? 'match' : 'matches'} found
                </h2>
              </div>
            )}

            {/* No Results */}
            {searchResults.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-xl">
                <div className="w-16 h-16 rounded-full bg-[hsl(var(--muted))] flex items-center justify-center mb-4">
                  <MagnifyingGlassIcon className="w-8 h-8 text-[hsl(var(--muted-foreground))]" />
                </div>
                <h3 className="text-xl font-bold text-[hsl(var(--foreground))] mb-2">
                  No matches found
                </h3>
                <p className="text-[hsl(var(--muted-foreground))] text-center">
                  Try different keywords or broaden your search query
                </p>
              </div>
            )}

            {/* Results List */}
            {searchResults.length > 0 && (
              <div className="space-y-4">
                {searchResults.map((match, index) => {
                  // Find matching document from storeDocuments by ID
                  const docId = match.metadata?.document_id;
                  const doc = storeDocuments.find(d => d.id === docId);
                  const fileName = doc?.documentName || match.metadata?.source || 'Unknown';
                  const extension = fileName.split('.').pop()?.toLowerCase() || '';

                  return (
                    <div
                      key={index}
                      className="group rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 transition-all hover:shadow-md hover:border-[hsl(var(--primary))]/50"
                    >
                      <div className="flex items-start gap-4">
                        {/* File Icon */}
                        <div className="w-12 h-12 flex-shrink-0 flex items-center justify-center rounded-lg bg-[hsl(var(--muted))]">
                          {getFileIcon(fileName)}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          {/* Document Name */}
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <h3 className="font-semibold text-[hsl(var(--foreground))]">
                                {fileName}
                              </h3>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs text-[hsl(var(--muted-foreground))] uppercase font-medium">
                                  {extension}
                                </span>
                                <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                  • Match #{index + 1}
                                </span>
                                {match.metadata?.page_number && (
                                  <>
                                    <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                      •
                                    </span>
                                    <span className="text-xs text-[hsl(var(--primary))] font-medium">
                                      Page {match.metadata.page_number}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Content Snippet */}
                          <div className="bg-[hsl(var(--muted))] rounded-lg p-4 mt-3">
                            <p className="text-sm text-[hsl(var(--foreground))] leading-relaxed italic">
                              "{match.content}"
                            </p>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-3 mt-3">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(match.content);
                                toast({
                                  title: "Copied!",
                                  description: "Content copied to clipboard",
                                });
                              }}
                              className="text-xs text-[hsl(var(--primary))] hover:underline flex items-center gap-1"
                            >
                              <CheckCircleIcon className="w-3 h-3" />
                              Copy snippet
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </UserWorkspaceLayout>
  );
}
