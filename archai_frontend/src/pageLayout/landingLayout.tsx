"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import NavTrail from "@/components/custom/navTrail";
import { api, ApiError } from "@/helpers/unifiedAPI";
import { Chat } from "@/types/layout";
import { useNotif } from "@/hooks/useNotif";
import {
    DocumentChartBarIcon , 
    ChatBubbleLeftRightIcon,
    ClipboardDocumentCheckIcon,
    ClockIcon,
    BuildingLibraryIcon,
    PencilSquareIcon,
    ArchiveBoxArrowDownIcon,
    TrashIcon,
} 
    
    from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../zusStores/useSidebarStore";
import { useHasMounted } from "@/hooks/useHasMounted";
import SignoutButton from "@/components/custom/signoutButton";
import { apiService } from "@/helpers/apiService";

export default function LandingPageLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const mounted = useHasMounted();

 
  const sidebarOpen = useSidebarStore((s) => s.open);
  const closeSidebar = useSidebarStore((s) => s.closeSidebar);
  


  const [recentChats, setRecentChats] = useState<Chat[]>([]);
  const [showChats, setShowChats] = useState(true);

  const { toast } = useNotif();

 

  //Auth check
  useEffect(() => {
    const token = localStorage.getItem("token");
  
    if (!token) {
      router.push("/signin");
    }
  }, [router]);

  //Fetch chats on route change
  useEffect(() => {
    fetchRecentChats();
  }, [pathname]);

  useEffect(() => {
    const handleConversationsUpdated = () => {
      fetchRecentChats();
    };

    window.addEventListener("conversations-updated", handleConversationsUpdated);
    return () => {
      window.removeEventListener("conversations-updated", handleConversationsUpdated);
    };
  }, []);

  const fetchRecentChats = async () => {
    try {
      const res = await apiService.conversation.conversationListAll()
      //const data = await api.get("/api/chat?limit=5");
      setRecentChats(res.data);
    } catch (error) {
      console.error("Failed to fetch chats:", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
    }
  };

  const handleLogout = () => {
    const confirmed = confirm("Sign out?")
    if(confirmed){
      localStorage.removeItem("token");
      router.push("/signin");
    }

  };

  const navigation = [
    {name: "Workspace", href:"/workspace", icon:BuildingLibraryIcon },
    {name: "start new chat", href:'/workspace/conversations/create', icon:PencilSquareIcon},
    { name: "Manage Conversations", href: "/workspace/conversations", icon: ChatBubbleLeftRightIcon },
    { name: "Document stores", href: "/workspace/document-store", icon: DocumentChartBarIcon },
    {name:"Create document store", href:"/workspace/document-store/new", icon:ClipboardDocumentCheckIcon},
    {name:"Upload files", href:"/workspace/bucketUpload", icon:ArchiveBoxArrowDownIcon},
    {name:"Manage files", href:"/workspace/files", icon:TrashIcon},
  ];

  const renderSideBarHeader = () => (
    <div className="flex h-16 items-center border-b-2 border-border/70 px-6">
      <Link
        href="/workspace"
        className="flex items-center text-lg font-semibold hover:text-primary transition-colors"
      >
        <img
          src="/HKU_logo.png"
          alt="HKU_logo"
          className="w-12 h-12 mr-3"
        />
        Gen AI APSAP
      </Link>

      <button
        onClick={closeSidebar}
        className="ml-auto p-2 rounded-md hover:bg-accent transition-colors"
        aria-label="Close sidebar"
      >
        ✕
      </button>
    </div>
  );

  const renderQuickLinks = (item:any)=>{
    const isActive =
    item.href === pathname 

    return (<Link
            key={item.name}
            href={item.href}
            className={`group flex items-center rounded-lg px-4 py-3 text-sm font-medium transition-all ${
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            }`}
          >
            <item.icon className="mr-3 h-5 w-5" />
            {item.name}
          </Link>)
  }

  const renderChatsToggleButton = ()=>(
              <button 
                  onClick={() => setShowChats(!showChats)}
                  className="flex w-full items-center rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent/50 
                  hover:text-foreground transition-colors group"
                >
                  <ClockIcon className={`mr-3 h-5 w-5 transition-transform duration-200 ${
                      showChats
                        ? "text-primary scale-110"
                        : "group-hover:scale-110"
                    }`}
                  />
                  <span>Recent Chats</span>
                  <svg 
                    className={`ml-auto h-4 w-4 transition-transform ${showChats ? 'rotate-180' : ''}`}
                    fill="none" 
                    viewBox="0 0 24 24" 
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
          </button>
  )

  const renderChatLink = (chat: Chat)=>(
        <Link
            key={chat.chatId}
            href={`/workspace/conversations/${chat.chatId}`}
            className="flex items-center rounded-lg px-4 py-2 text-sm text-muted-foreground hover:bg-accent/50 hover:text-foreground"
          >
            <span className="truncate">{chat.title}</span>
        </Link>
  )
      

  const renderSideBarNav = () => (
    <nav className="flex-1 space-y-2 px-4 py-6">
      <h1 className=" place-self-center text-lg font-bold">Shortcuts Menu</h1>
      {navigation.map((item) => {
        return renderQuickLinks(item)
      })}

      {/* User has chats */}
      {recentChats.length > 0 && (
        <div className="pt-4">
          {renderChatsToggleButton()}

          {/* Show chat state is true */}
          {showChats && (
            <div className="mt-2 space-y-1 ml-2">

              {/* Render each chat one by one */}
              {recentChats.map((chat) => (
                renderChatLink(chat)
              ))}

            </div>
          )}
        </div>
      )}
    </nav>
  );

  const renderSideBarFooter = () => (
    <div className="border-t p-4">
      <SignoutButton onClick={handleLogout}/>
    </div>
  );

  const renderSideBar = ()=>(
        <div className="flex h-full flex-col">

          {/* Sidebar header */}
          {renderSideBarHeader()}

          {/* Navigation */}
          {renderSideBarNav()}

          {/* User profile and logout */}
          {renderSideBarFooter()}

        </div>
  )

  const renderBGImg = ()=>(
        <div
          className="absolute inset-0 bg-cover bg-center z-0"
          style={{ backgroundImage: "url('/APSAP.png')" }}
        />
  )

  
  if (!mounted) return null;
  return (
    <div className="min-h-screen bg-background">
      

      {/* Sidebar */}
      <div
        className={`
          fixed 
          inset-y-0 
          left-0 
          z-40 
          w-64 
          transform bg-card border-r 
          transition-transform 
          duration-200 
          ease-in-out 
          ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* sidebar */}
        {renderSideBar()}
      </div>

      {/* Main content */}
      <div className={`transition-all duration-200 ${
          sidebarOpen ? "lg:pl-64" : "pl-0"
        }`}>
       <main className="relative min-h-screen py-6 px-4 sm:px-6 lg:px-8 overflow-hidden">
            {/* Background image */}
            {renderBGImg()}

            {/* Dim overlay */}
            <div className="absolute inset-0 bg-black/75 z-0" />

            {/* Foreground content */}
            <div className="relative z-10">
                <NavTrail />

                <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
                <div className="p-6 max-w-7xl w-full">
                    {children}
                </div>
                </div>
            </div>
            </main>
      </div>
    </div>
  );
}
