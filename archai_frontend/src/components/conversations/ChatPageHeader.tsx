import Link from "next/link";
import { ChatHeaderPropsInterface } from "@/types/chat";
import { MagnifyingGlassCircleIcon,PlusCircleIcon } from "@heroicons/react/24/solid";

export default function ChatHeader({ 
  searchChatString, 
  setSearchChatString 
}: ChatHeaderPropsInterface) {
  return (
    <div className="rounded-lg shadow-sm p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="">
          <h2 className="text-3xl font-bold tracking-tight bg-primary bg-clip-text text-transparent">
            Recent chats ⛏️
          </h2>
          <h3 className="text-muted-foreground mt-2">
            Search for a chat by name or Click on a chat below to resume the conversation
          </h3>
        </div>
        
      </div>

      <div className="mt-2 relative">
        <div className="relative">
          <MagnifyingGlassCircleIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Enter chat name to search..."
            value={searchChatString}
            onChange={(e) => setSearchChatString(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-full border bg-background/50 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all duration-200"
          />
        </div>
      </div>
    </div>
  );
}