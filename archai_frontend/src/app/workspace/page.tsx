"use client";

import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useEffect } from "react";
import {
  ChatBubbleLeftRightIcon,
  TableCellsIcon,
  ChatBubbleLeftEllipsisIcon,
  DocumentChartBarIcon,
  CloudArrowUpIcon,
  ArrowRightIcon,
  FolderIcon,
} from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../../zusStores/useSidebarStore";



export default function MainPage() {
  const closeSidebar = useSidebarStore((s) => s.closeSidebar);

  useEffect(() => {
    closeSidebar();
  }, [closeSidebar]);

  // Shortcut card data for easy maintenance
  const shortcuts = [
    {
      title: "New Conversation",
      description: "Begin a new conversation with your documents",
      icon: ChatBubbleLeftRightIcon,
      href: "/workspace/conversations/create",
    },
    {
      title: "Create Document Store",
      description: "Upload and manage your archaeological documents",
      icon: TableCellsIcon,
      href: "/workspace/document-store/new",
    },
    {
      title: "Manage Conversations",
      description: "Revisit all your previous chats",
      icon: ChatBubbleLeftEllipsisIcon,
      href: "/workspace/conversations",
    },
    {
      title: "View Document Stores",
      description: "Get an overview of all your document collections",
      icon: DocumentChartBarIcon,
      href: "/workspace/document-store",
    },
    {
      title: "Upload Files",
      description: "Upload your Archaeological Documents",
      icon: CloudArrowUpIcon,
      href: "/workspace/bucketUpload",
    },
    {
      title: "Manage Files",
      description: "Select uploaded files and permanently delete their related data",
      icon: FolderIcon,
      href: "/workspace/files",
    },
  ];

  const renderShortcutsCard = () => (
    <div className="row-span-4 bg-card rounded-xl border p-6 shadow-sm">
      <h2 className="text-2xl font-bold mb-6 text-foreground text-center">
        Quick Actions
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 place-items-center">
        {shortcuts.map((shortcut, index) => (
          <a
            key={index}
            href={shortcut.href}
            className="w-full max-w-sm flex flex-col items-center p-6 border rounded-lg hover:bg-accent hover:shadow-md transition-all duration-200 group h-full min-h-[200px]"
          >
            <div className="flex flex-col items-center w-full flex-1">
              {/* Icon with background */}
              <div className="bg-primary/15 p-4 rounded-full mb-4 group-hover:bg-primary/25 group-hover:scale-110 transition-all duration-200">
                <shortcut.icon className="h-8 w-8 text-primary" />
              </div>

              {/* Title */}
              <h3 className="font-semibold text-lg mb-2 text-foreground text-center">
                {shortcut.title}
              </h3>

              {/* Description - limit to 2 lines with ellipsis */}
              <p className="text-sm text-muted-foreground text-center mb-3 line-clamp-2">
                {shortcut.description}
              </p>

              {/* Arrow icon - appears on hover */}
              <ArrowRightIcon className="h-5 w-5 text-primary opacity-0 group-hover:opacity-100 transform -translate-x-2 group-hover:translate-x-0 transition-all duration-200 mt-auto" />
            </div>
          </a>
        ))}
      </div>
    </div>
  );

  const renderTitleHeader = () => (
    <div className="mb-12 text-center">
      <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent mb-4">
        Welcome to the APSAP RAG Chatbot 🏛️🏺⛏️
      </h1>
      <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
        Your AI-powered archaeology research assistant & tutor. Explore Document stores and chat with your documents.
      </p>
    </div>
  );

  return (
    <UserWorkspaceLayout>
      <div className="p-6 max-w-7xl mx-auto">
        {/* Welcome, title section */}
        {renderTitleHeader()}

        {/* Stats Cards Section */}
        <div className="grid grid-cols-1 gap-6 mb-12">
          {/* Shortcuts card */}
          {renderShortcutsCard()}
        </div>
      </div>
    </UserWorkspaceLayout>
  );
}
