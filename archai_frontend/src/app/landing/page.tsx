"use client";

import { ApiError } from "@/helpers/unifiedAPI";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useEffect, useState } from "react";
import { CircleStackIcon 
      , ChatBubbleLeftRightIcon,
      TableCellsIcon,
      ChevronDoubleRightIcon,
      ChevronDoubleLeftIcon, PlusCircleIcon
    } from "@heroicons/react/24/solid";
import LandingPageLayout from "@/pageLayout/landingLayout";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/custom/customButton";
import { useSidebarStore } from "../../../zusStores/useSidebarStore";
import { apiService } from "@/helpers/apiService";


export default function MainPage() {

  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter()
  const closeSidebar = useSidebarStore((s) => s.closeSidebar);

   useEffect(() => {
    closeSidebar();
  }, [closeSidebar]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setIsLoading(true);
        // const [kbData, chatData] = await Promise.all([
        //   apiService.documentStore.getAll(),  
        //   apiService.chat.getAll(), 
        // ]);


      } catch (error) {
        console.error("Failed to fetch stats:", error);
        if (error instanceof ApiError && error.status === 401) {
          return;
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);



  const renderTitleHeader = ()=>(
    <div className="mb-12 text-center ">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent mb-4">
            Welcome to the APSAP RAG Chatbot 🏛️🏺⛏️ 
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Your AI-powered archaeology research assistant & tutor. Explore Document stores and chat with your documents.
          </p>
        </div>
  )

  return (
    <LandingPageLayout>
      
      <div className="p-6 max-w-7xl mx-auto">
        {/* Welcome, title section */}
        {renderTitleHeader()}

        {/* Get started */}
        <div className=" place-self-center ">
            
                <ActionButton
                  onClick={() =>
                    router.push(`/workspace`)
                  }
                >
                  <PlusCircleIcon className="w-4 h-4 mr-2" />
                  Get started !
                </ActionButton>
        </div>
                
    </div>
    </LandingPageLayout>
  );
}