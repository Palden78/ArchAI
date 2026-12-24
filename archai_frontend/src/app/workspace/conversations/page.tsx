"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { ChatSessionInterface } from "@/types/chat";
import { useChatOperations } from "@/helpers/useChatOperations";
import ChatCard from "@/components/conversations/ChatDisplayCard";
import ChatHeader from "@/components/conversations/ChatPageHeader";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/custom/customButton";
import { PlusCircleIcon } from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../../../zusStores/useSidebarStore";

export default function UserChatPage() {
  const [chatsArray, setChatsArray] = useState<ChatSessionInterface[]>([]);
  const [searchChatString, setSearchChatString] = useState("");
  const { getAllChats, deleteChat } = useChatOperations();
  const router = useRouter()
  const openSidebar = useSidebarStore((s) => s.openSidebar);

  // Filter chats based on search string
  const filteredChats = chatsArray.filter((chat) =>
    chat.title.toLowerCase().includes(searchChatString.toLowerCase())
  );

  // Get all user chats on mount and rerender
  useEffect(() => {
    const fetchChats = async () => {
      const chats = await getAllChats();
      setChatsArray(chats);
    };
    fetchChats();
  }, []);

  useEffect(() => {
      openSidebar();
    }, [openSidebar]);

  const handleDeleteChat = async (id: number) => {
    const success = await deleteChat(id);
    if (success) {
      setChatsArray((prev) => prev.filter((chat) => chat.chatId !== id));
    }
  };

  const renderChats = ()=>(
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {filteredChats.map((chat) => (
            <ChatCard 
              key={chat.chatId} 
              chat={chat} 
              onDelete={handleDeleteChat} 
            />
          ))}
        </div>
  )

  const renderNoChatsFound = ()=>(
        <div className="text-center py-16 bg-card rounded-lg border">
            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-12 w-12 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c-.6 4.4-3.2 7-6.9 7s-6.3-2.6-6.9-7c.6-4.4 3.2-7 6.9-7s6.3 2.6 6.9 7z" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-foreground">
              No conversations yet
            </h3>
            <p className="mt-2 text-muted-foreground">
              Start a new chat to begin exploring your document stores
            </p>
            <Link
              href="/workspace/conversations/create"
              className="mt-6 inline-flex items-center justify-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors duration-200"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Start Your First Chat
            </Link>
          </div>
  )

  const renderCreateChatButton = ()=>(
      <div className="fixed bottom-12 right-8 z-50">
        <ActionButton
          onClick={() =>
            router.push(`/workspace/conversations/create`)
          }
        >
          <PlusCircleIcon className="w-4 h-4 mr-2" />
          Start New Chat 
        </ActionButton>
      </div>
  )

  return (
    <UserWorkspaceLayout>
      <div className="space-y-6">

        {/* chat header UI including chat search */}
        <ChatHeader 
          searchChatString={searchChatString}
          setSearchChatString={setSearchChatString}
        />

        {/* render all chats in an organised grid format */}
        {renderChats()}
        
        {/* if no chats have been created yet  */}
        {chatsArray.length === 0 && renderNoChatsFound()}
      </div>

      {/* button to create new chat */}
      {renderCreateChatButton()}
    </UserWorkspaceLayout>
  );
}