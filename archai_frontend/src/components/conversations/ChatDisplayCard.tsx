
import Link from "next/link";
import { ChatCardPropsInterface } from "@/types/chat";
import { ChatBubbleBottomCenterTextIcon,ArchiveBoxXMarkIcon } from "@heroicons/react/24/solid";


export default function ChatCard({ chat, onDelete }: ChatCardPropsInterface) {
  const getLastMessage = () => {
    if (chat.messages.length === 0) return "";
    const lastMessage = chat.messages[chat.messages.length - 1].content;
    return lastMessage.includes("__LLM_RESPONSE__")
      ? lastMessage.split("__LLM_RESPONSE__")[1]
      : lastMessage;
  };

  return (
    <div className="group relative bg-card rounded-xl border shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
      <Link href={`/workspace/conversations/${chat.chatId}`}>
        <div className="p-5">
          <div className="flex items-start gap-4">
            <div className="bg-primary/10 rounded-lg p-2">
              <ChatBubbleBottomCenterTextIcon className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg truncate group-hover:text-primary transition-colors">
                {chat.title}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {new Date(chat.createTime).toLocaleDateString()}
              </p>
            </div>
          </div>
          {/* {chat.messages.length > 0 && (
            <p className="text-sm text-muted-foreground mt-4 line-clamp-2">
              Latest message: {getLastMessage()}
            </p>
          )} */}
        </div>
      </Link>
      <button
      onClick={(e) => {
        e.preventDefault();
        onDelete(chat.chatId);
      }}
      className="absolute top-4 right-4 p-2  hover:bg-destructive/10 group/delete"
    >
      <ArchiveBoxXMarkIcon className="h-4 w-4 text-muted-foreground group-hover/delete:text-destructive transition-colors" />
    </button>

     
    </div>
  );
}