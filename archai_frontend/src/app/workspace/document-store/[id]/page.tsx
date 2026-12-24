"use client";


import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useParams } from "next/navigation";
//Helper components
import { DisplayDocumentStoreDocs } from "@/components/document_store_list_display/displayDocsInList";
import { useRouter } from "next/navigation";
import { useSidebarStore } from "../../../../../zusStores/useSidebarStore";
import { useEffect } from "react";



export default function KnowledgeBaseDocumentInfoPage() {

  //Retrieve the Doc store id from the url
  const { id } = useParams() as { id: string };
  const kB_ID = parseInt(id, 10);

  const openSidebar = useSidebarStore((s) => s.openSidebar);



  const router = useRouter()

  useEffect(() => {
      openSidebar();
    }, [openSidebar]);

  return (
    <UserWorkspaceLayout>
      <div className="flex justify-center items-center mb-8">
        <h1 className="text-3xl font-bold">Collection of documents in Document Store # {kB_ID} 📜</h1>
      </div>

      <div className="mt-8">
        <DisplayDocumentStoreDocs KB_ID={kB_ID} />
      </div>
    </UserWorkspaceLayout>
  );
}
