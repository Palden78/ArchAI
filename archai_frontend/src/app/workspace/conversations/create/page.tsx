"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { ApiError } from "@/helpers/unifiedAPI";
import { KnowledgeBaseInterface } from "@/types/chat";
import { useNotif } from "@/hooks/useNotif";

import { FolderPlusIcon, DocumentChartBarIcon } from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../../../../zusStores/useSidebarStore";

import { apiService } from "@/helpers/apiService";

export default function NewChatPage() {
  const router = useRouter();

  const [err, setErr] = useState("");
  const [title, setChatTitle] = useState("");

  const [availableKBs, setAvailableKBs] = useState<KnowledgeBaseInterface[]>([]);
  const [chosenKBs, setChosenKBs] = useState<number[]>([]);
  
  const [submittingCreateChatForm, setSubmittingCreateChatForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useNotif();

    const openSidebar = useSidebarStore((s) => s.openSidebar);

  useEffect(() => {
    fetchKnowledgeBases();
  }, []);

  useEffect(() => {
    openSidebar();
  }, [openSidebar]);

  const fetchKnowledgeBases = async () => {
    try {
      const res = await apiService.documentStore.getAll()
      setAvailableKBs(res.data);
      setIsLoading(false);
    } 
    catch (error) {
      console.error("Failed to fetch document stores:", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmittingCreateChatForm(true);
    if (chosenKBs.length === 0) {
      setErr("Please select at least one doc store");
      return;
    }

    setErr("");

    try {
      const res = await apiService.conversation.createNew({
        chatName: title,
        documentStoreIds: chosenKBs,
      })

      router.push(`/workspace/conversations/${res.data.chatId}`);
    } catch (error) {
      console.error("Failed to create chat:", error);
      if (error instanceof ApiError) {
        setErr(error.message);
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      } else {
        setErr("Failed to create chat");
      }
    } finally {
      setSubmittingCreateChatForm(false);
    }
  };

  const toggleKnowledgeBase = (id: number) => {
    console.log('TOGGLING')
    setChosenKBs((prev) => {
      if (prev.includes(id)) {
        return prev.filter((kbId) => kbId !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const renderWithNoKnowledgeBases = ()=>(
      <UserWorkspaceLayout>
        <div className="max-w-2xl mx-auto text-center py-16 px-4">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary/10 mb-6">
            <DocumentChartBarIcon className="h-12 w-12 text-primary" />
          </div>
          
          <h2 className="text-3xl font-bold tracking-tight mb-4">
            No Document Stores Found
          </h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            You need to create at least one document store before starting a chat.
          </p>
          <Link
            href="/workspace/document-store"
            className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-8 py-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <FolderPlusIcon className="mr-2 h-5 w-5" />
            Create Document Store
          </Link>
        </div>
      </UserWorkspaceLayout>
  )

  const renderTitle = ()=>(
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold bg-primary bg-clip-text text-transparent mb-3">
            Start a New Conversation 💬
          </h1> 
        </div>
  )

  const renderChatCreateForm = ()=>(
        <form onSubmit={handleSubmit} className="space-y-8 bg-card rounded-xl border p-6 shadow-sm">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="title"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 mb-2 block"
              >
                Chat Title
              </label>
              <input
                id="title"
                value={title}
                onChange={(e) => setChatTitle(e.target.value)}
                type="text"
                required
                placeholder="Enter a title for your chat session"
                className="flex h-12 w-full rounded-lg border border-input bg-background px-4 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Document Stores 🗂️</h3>
                <div className="relative w-64">
                </div>
              </div>
              
              <p className="text-sm text-muted-foreground">
                Select one or more document stores to chat with
              </p>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-1">
                {availableKBs.length > 0 ? (
                  availableKBs.map((kb) => (
                    <div
                      key={kb.id}
                      className={`group rounded-lg border p-4 cursor-pointer transition-all duration-200 hover:shadow-md ${
                        chosenKBs.includes(kb.id)
                          ? "border-primary bg-primary/5 shadow-sm"
                          : "hover:border-primary/50"
                      }`}
                      onClick={() => toggleKnowledgeBase(kb.id)}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="relative flex items-center justify-center mt-0.5">
                          <input
                            type="checkbox"
                            className="peer h-4 w-4 shrink-0 rounded border border-primary text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:ring-offset-2 "
                            checked={chosenKBs.includes(kb.id)}
                            //Stop event propagation, no duplicate toggles 
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleKnowledgeBase(kb.id)}
                          />
                          
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            <DocumentChartBarIcon className="h-4 w-4 text-muted-foreground" />
                            <h4 className="font-medium group-hover:text-primary transition-colors">
                              {kb.name}
                            </h4>
                          </div>
                          <div className="flex row">
                            <p className="text-sm font-normal line-clamp-2 mr-2">
                              Description: 
                            </p>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {kb.description || "No description provided"}
                            </p>
                          </div>
                         
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full text-center py-8">
                    <p className="text-muted-foreground">No Document stores match your search</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {err && (
            <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
              {err}
            </div>
          )}

          <div className="flex justify-end space-x-4 pt-4 border-t">
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center justify-center rounded-lg text-base font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-12 px-6 py-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingCreateChatForm || chosenKBs.length === 0}
              className="inline-flex items-center justify-center rounded-lg text-base font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-6 py-3"
            >
              {submittingCreateChatForm ? "Creating Chat..." : "Start Chat"}
            </button>
          </div>
        </form>
  )

  
  // No document stores found, render without doc stores
  if (!isLoading && availableKBs.length === 0) {
    return renderWithNoKnowledgeBases();
  }
  // There are doc stores, render normally
  return (
    <UserWorkspaceLayout>
      <div className="max-w-4xl mx-auto space-y-8 px-4 py-8">
        
        {/* upper title section */}
        {renderTitle()}

        {/* form to create new conversation */}
        {renderChatCreateForm()}

      </div>
    </UserWorkspaceLayout>
  );
}
