
import { ApiError } from "@/helpers/unifiedAPI";
import { ChatSessionInterface } from "@/types/chat";
import { useNotif } from "@/hooks/useNotif";
import { apiService } from "./apiService";

export function useChatOperations() {

  const {toast} = useNotif()
  
  const getAllChats = async (): Promise<ChatSessionInterface[]> => {
    try {
      const res = await apiService.conversation.conversationListAll();
      return res.data;
    } catch (error) {
      console.error("Failed to get chats: ", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
      return [];
    }
  };

  const deleteChat = async (id: number): Promise<boolean> => {
    if (!confirm("Are you sure you want to delete this chat?")) return false;
    try {
      await apiService.conversation.deleteById(id);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("conversations-updated"));
      }
      toast({
        title: "Success",
        description: "Chat deleted successfully",
      });
      return true;
    } catch (error) {
      console.error("Failed to delete chat:", error);
      if (error instanceof ApiError) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive",
        });
      }
      return false;
    }
  };

  return { getAllChats, deleteChat };
}
