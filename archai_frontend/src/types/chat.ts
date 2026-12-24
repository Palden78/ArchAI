//Interfaces for chat pages

export interface ChatSessionInterface {
  chatId: number;
  title: string;
  createTime: string;
  updateTime : string;
  messages: ChatMessageInterface[];
  knowledge_base_ids: number[];
}

export interface ChatMessageInterface {
  id: number;
  content: string;
  is_bot: boolean;
  created_at: string;
}

export interface ChatHeaderPropsInterface {
  searchChatString: string;
  setSearchChatString: (value: string) => void;
}

export interface ChatCardPropsInterface {
  chat: ChatSessionInterface;
  onDelete: (id: number) => void;
}

//Interface of document store for creating a new chat
export interface KnowledgeBaseInterface {
  id: number;
  name: string;
  description: string;
}

//Interfaces for specific chat pages 
export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: UICitation[];
  toolEvents?: AgentToolEvent[];
  reasoningContent?: string;
}

export interface ChatMessage {
  id: number;
  content: string;
  role: "assistant" | "user";
  created_at: string;
  reasoning_content?: string;
  tool_events?: Array<{
    event: string;
    tool: string;
    tool_call_id?: string;
    input?: string;
    output_summary?: string;
    error?: string;
  }>;
}

export interface ChatInfo {
  id: number;
  title: string;
  messages: ChatMessage[];
}

export type ConversationTool =
  | "browse_document_metadata"
  | "search_document_store"
  | "search_findings"
  | "search_online"
  | "get_current_datetime";

export interface ConversationTraceRequest {
  chatId: number;
  message: string;
  tools?: ConversationTool[];
  model?: string;
  timezone?: string;
}

export interface UICitation {
  id: number;
  text: string;
  metadata: Record<string, any>;
}

export interface KnowledgeBaseName {
  name: string;
}

export interface FileInfo{
  file_name: string;
  knowledge_base: KnowledgeBaseName;
}

export interface AgentToolEvent {
  event: "tool_start" | "tool_end" | "tool_error";
  tool: string;
  tool_call_id?: string;
  input?: string;
  output_summary?: string;
  error?: string;
}

export interface CitationLink {
  knowledge_base: KnowledgeBaseName;
  document: FileInfo;
}
