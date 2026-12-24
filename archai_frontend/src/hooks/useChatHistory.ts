"use client";

import { useEffect, useState } from "react";
import { UIMessage, AgentToolEvent } from "@/types/chat";
import { adaptMessageForUI } from "@/helpers/chatMessageAdapter";
import { ChatMessage } from "@/types/chat";
import { apiService } from "@/helpers/apiService";

function mapToolEvents(raw: ChatMessage["tool_events"]): AgentToolEvent[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const merged: AgentToolEvent[] = [];
  const startMap = new Map<string, AgentToolEvent>();
  for (const e of raw) {
    const ev: AgentToolEvent = {
      event: e.event as AgentToolEvent["event"],
      tool: e.tool,
      tool_call_id: e.tool_call_id,
      input: e.input,
      output_summary: e.output_summary,
      error: e.error,
    };
    if (ev.event === "tool_start") {
      if (ev.tool_call_id) startMap.set(ev.tool_call_id, ev);
      merged.push(ev);
    } else if (ev.tool_call_id && startMap.has(ev.tool_call_id)) {
      const start = startMap.get(ev.tool_call_id)!;
      Object.assign(start, {
        event: ev.event,
        output_summary: ev.output_summary,
        error: ev.error,
      });
    } else {
      merged.push(ev);
    }
  }
  return merged;
}

export function useChatHistory(chatId: number) {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!chatId) return;

    async function loadHistory() {
      try {
        const response = await apiService.conversation.getById(chatId);
        const data: ChatMessage[] = response.data || [];

        const adapted = data.map((chatMessage: ChatMessage) => {
          const messageForAdapter = {
            ...chatMessage,
            id: chatMessage.id.toString(),
          };
          const uiMessage = adaptMessageForUI(messageForAdapter);
          uiMessage.toolEvents = mapToolEvents(chatMessage.tool_events);
          if (chatMessage.reasoning_content) {
            uiMessage.reasoningContent = chatMessage.reasoning_content;
          }
          return uiMessage;
        });

        setMessages(adapted);
      } catch (err) {
        console.error("Failed to load chat history:", err);
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, [chatId]);

  return {
    messages,
    loading,
    setMessages,
  };
}
