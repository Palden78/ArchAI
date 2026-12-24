//Types for the navigation trail component

export interface ChatInfoNav {
  id: number;
  title: string;
  created_at: string;
  messages: MessageInfoNav[];
  knowledge_base_ids: number[];
}

export interface  MessageInfoNav {
  id: number;
  content: string;
  is_bot: boolean;
  created_at: string;
}

export interface TrailSegmentNav {
  href: string;
  name: string;
  isLast: boolean;
}

