"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "../shared/theme_toggle";
import { useEffect } from "react";
import { ChatInfoNav, TrailSegmentNav } from "@/types/navigation";
import { BuildingLibraryIcon,PlayIcon } from "@heroicons/react/24/solid";
import {XMarkIcon, Bars4Icon} from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../../zusStores/useSidebarStore";
import SignoutButton from "./signoutButton";
import { useRouter } from "next/navigation";
import { apiService } from "@/helpers/apiService";


const NavTrail = () => {
  const router = useRouter();
  const pathname = usePathname();
  const [currentChatTitle, setCurrentChatTitle] = React.useState<string | null>(null);
  const [loadingTitle, setLoadingTitle] = React.useState(false);

  const sidebarOpen = useSidebarStore((s) => s.open);
  const toggleSidebar = useSidebarStore((s) => s.toggleSidebar)

  // Generate clickable trail segments
  const buildTrail = (): TrailSegmentNav[] => {
    const segments = pathname.split("/").filter(Boolean);
    return segments.map((segment, idx) => {
      const href = "/" + segments.slice(0, idx + 1).join("/");
      const name =
        segment.match(/^\[.*\]$/) ? "Details" : segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " ");
      return {
        href,
        name,
        isLast: idx === segments.length - 1,
      };
    });
  };

  // Detect chat detail page and fetch title
 useEffect(() => {
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length >= 3 && segments[1] === "chat" && !isNaN(Number(segments[2]))) {
      fetchChatTitle(Number(segments[2]));
    } else {
      setCurrentChatTitle(null);
    }
  }, [pathname]);

  const fetchChatTitle = async (chatId: number) => {
    setLoadingTitle(true);
    try {
      const response = await apiService.conversation.conversationListAll();
      const conversations = response.data || [];
      const matchingChat = conversations.find((c: { chatId: number }) => c.chatId === chatId);
      setCurrentChatTitle(matchingChat?.title || null);
    } catch (error) {
      console.error("Unable to fetch chat title:", error);
      setCurrentChatTitle(null);
    } finally {
      setLoadingTitle(false);
    }
  };

  const handleLogout = () => {
    const confirmed = confirm("Sign out?")
    if(confirmed){
      localStorage.removeItem("token");
      router.push("/signin");
    }
  };

  const renderSignout = () => (
        <SignoutButton onClick={handleLogout}/>
  );

  const renderNavigationTrail = ()=>(
    <div className="flex items-center space-x-2 ml-6">
        <Link
          href="/workspace"
          className="flex items-center hover:text-foreground transition-colors"
        >
          <BuildingLibraryIcon className="h-4 w-4" />
        </Link>

        {segments.map((segment, idx) => {
          // Special case for chat detail page
          if (isChatDetail && idx === 2 && segment.name === segments[2].name) {
            return (
              <div key={segment.href} className="flex items-center">
                <PlayIcon className="h-4 w-4 mx-2 text-muted-foreground/50" />
                {loadingTitle ? (
                  <span className="text-foreground font-medium">Loading...</span>
                ) : currentChatTitle ? (
                  <span className="text-foreground font-medium">{currentChatTitle}</span>
                ) : (
                  <span className="text-foreground font-medium">Chat</span>
                )}
              </div>
            );
          }

          return (
            <div key={segment.href} className="flex items-center">
              <PlayIcon className="h-4 w-4 mx-2 text-muted-foreground/50" />
              {segment.isLast ? (
                <span className="text-foreground font-medium">{segment.name}</span>
              ) : (
                <Link
                  href={segment.href}
                  className="hover:text-foreground transition-colors"
                >
                  {segment.name}
                </Link>
              )}
            </div>
          );
        })}
      </div>
  )

  const renderToggleButton = () => (
    <button
      onClick={toggleSidebar}
      className="h-10 flex items-center justify-center rounded-md border border-border hover:bg-accent transition-colors px-4"
      aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
    >
      {sidebarOpen ? (
        <div className="flex items-center">
          <p className="mr-1">Close</p>
          <XMarkIcon className="h-5 w-5" />
        </div>

      ) : (
        <div className="flex items-center">
          <p className="mr-1">Menu</p>
          <Bars4Icon className="h-5 w-5" />
        </div>
      )}
    </button>
  );

  if (pathname === "/") return null;

  const segments = buildTrail();
  const isChatDetail = segments.length >= 3 && segments[1].name === "chat" && !isNaN(Number(segments[2]));

  return (
    <nav className="flex items-center text-base text-muted-foreground mb-6 justify-between bg-[hsl(var(--navBar))] p-2 z-50">
      {/* LEFT SIDE: trail - UNCHANGED */}
      {renderNavigationTrail()}

      {/* RIGHT SIDE: theme toggle, signout, and menu button - grouped together */}
      <div className="flex items-center gap-2 ml-auto">
        <ThemeToggle />
        {renderSignout()}
        {renderToggleButton()}
      </div>
    </nav>
  );
};

export default NavTrail;
