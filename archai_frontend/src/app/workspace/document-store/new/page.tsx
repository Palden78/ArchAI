"use client";
import { ApiError } from "@/helpers/unifiedAPI";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEffect } from "react";

import { useNotif } from "@/hooks/useNotif";

import { useSidebarStore } from "../../../../../zusStores/useSidebarStore";
import { apiService } from "@/helpers/apiService";

export default function NewKnowledgeBasePage() {

  // State variables
  const [formSubmissionInProgress, setFormSubmissionInProgress] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  
  // Router for navigation and toast for notifications
  const router = useRouter();
  const { toast } = useNotif();

  const openSidebar = useSidebarStore((s) => s.openSidebar);

  useEffect(() => {
      openSidebar();
    }, [openSidebar]);


  //Event handle to handle form submission
  const handleSubmitKBCreationForm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    // Form has been submitted
    setFormSubmissionInProgress(true);
    setErrorMessage("");

    try {
      // Get form data
      const formData = new FormData(event.currentTarget);

      const description = formData.get("description") as string;
      const name = formData.get("name") as string;

      const res = await apiService.documentStore.createNew({
        name,
        description,
      })


      // Redirect to the newly created document store
      router.push(`/workspace/document-store/${res.data.id}`);
    } catch (error) {
      console.error("Document store creation has failed", error);
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      } else {
        setErrorMessage("Document Store creation has failed");
      }
    } finally {
      // Reset the state value of form submission
      setFormSubmissionInProgress(false);
    }
  };

  const renderDocumentStoreCreationForm = ()=>(
    <div className="bg-card border p-8 shadow-sm">
          <form onSubmit={handleSubmitKBCreationForm} className="space-y-8">
            {/* Div for the document store name input */}
            <div className="space-y-4">
              <label htmlFor="name" className="text-base font-medium">
                Document store name 🗂️
              </label>
              <input
                type="text"
                id="name"
                name="name"
                required
                className="flex h-12 w-full 
                rounded-lg border 
                border-input bg-background 
                file:border-0 file:bg-transparent 
                file:text-sm file:font-medium 
                placeholder:text-muted-foreground 
                px-4 py-3 text-base 
                focus-visible:outline-none 
                focus-visible:ring-2 
                focus-visible:ring-ring focus-visible:ring-offset-2"
                placeholder="Enter document store name"
              />
            </div>

            {/* Div for the document store description input */}
            <div className="space-y-4">
              <label
                htmlFor="description"
                className="text-base font-medium"
              >
                Short description of the Document Store (optional) 📝
              </label>
              <textarea
                id="description"
                name="description"
                className="flex min-h-[120px] w-full rounded-lg border border-input bg-background px-4 py-3 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Enter document store description"
              />
            </div>

            {/* Action buttons */}
            <div className="flex justify-between items-center pt-4">
              <button
                type="button"
                onClick={() => router.back()}
                className="inline-flex items-center justify-center rounded-lg text-base font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-12 px-6 py-3"
              >
                Cancel
              </button>
              
              <button
                type="submit"
                disabled={formSubmissionInProgress}
                className="inline-flex items-center justify-center rounded-lg text-base font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-8 py-3"
              >
                {formSubmissionInProgress ? "Creating..." : "Create Document Store"}
              </button>
            </div>

            {/* For displaying errors */}
            {errorMessage && 
              <div className="mt-4 text-sm text-destructive bg-destructive/10 p-3 rounded-lg">
                {errorMessage}
              </div>
            }
          </form>
        </div>
  )

  const renderHeaderTitle = ()=>(
      <div className="mb-10 text-center">
        <h1 className="text-4xl font-bold bg-primary bg-clip-text text-transparent mb-3">
          Create Document Store 📄
        </h1>
        <p className="text-lg text-muted-foreground max-w-xl mx-auto">
          Create a new document store to organize and manage your documents
        </p>
      </div>
  )

  return (
    <UserWorkspaceLayout>

      <div className="max-w-3xl mx-auto px-4 py-8">
        {renderHeaderTitle()}

        {/* Form for creating new document stores */}
        {renderDocumentStoreCreationForm()}
        
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <p>After creating your document store, you may upload your archaeological documents to it</p>
        </div>

      </div>

    </UserWorkspaceLayout>
  );
}
