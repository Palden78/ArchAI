
//Workspace layout types
//Chat interface
export interface Chat {
  chatId: number;
  id: number;
  title: string;
  created_at: string;
  messages: Message[];
  knowledge_base_ids: number[];
}

//Chat messagess interface
export interface Message {
  id: number;
  content: string;
  is_bot: boolean;
  created_at: string;
}