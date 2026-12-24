"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { Response } from "@/components/conversations/response";
import { ToolExecutionPanel } from "@/components/conversations/ToolExecutionPanel";
import { ReasoningPanel } from "@/components/conversations/ReasoningPanel";
import { ModelSelector } from "@/components/conversations/ModelSelector";
import { normalizeCitationSyntax, removeOrphanCitations } from "@/helpers/chatMessageAdapter";
import { cn } from "@/helpers/core";
import { useChatHistory } from "@/hooks/useChatHistory";
import { PaperAirplaneIcon, UserCircleIcon } from "@heroicons/react/24/solid";
import { RobotIcon } from '@phosphor-icons/react';
import { useSidebarStore } from "../../../../../zusStores/useSidebarStore";
import { useChatStreamStore } from "../../../../../zusStores/useChatStreamStore";
import { API_ROUTES } from "@/helpers/apiRoutes";
import { streamApi } from "@/helpers/unifiedAPI";
import { AgentToolEvent, ConversationTool, ConversationTraceRequest, UICitation, UIMessage } from "@/types/chat";

// Stable fallback so Zustand selectors don't return a new [] reference every render.
const EMPTY_LIVE: UIMessage[] = [];

const TOOL_SHORTCUTS: Array<{ label: string; value: ConversationTool }> = [
  { label: "Browse Metadata", value: "browse_document_metadata" },
  { label: "Search Findings", value: "search_findings" },
  { label: "Search Document Store", value: "search_document_store" },
  { label: "Online Search", value: "search_online" },
  { label: "Current Datetime", value: "get_current_datetime" },
];

function stripThinkTags(text: string): string {
  // Remove complete <think>...</think> blocks
  let out = text.replace(/<think>[\s\S]*?<\/think>/gi, "");
  // If an unclosed <think> tag remains, remove everything from it onward
  const openIdx = out.search(/<think>/i);
  if (openIdx !== -1) {
    out = out.slice(0, openIdx);
  }
  return out;
}

export default function ChatPage() {
  const params = useParams();
  const id = Number(params.id);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  const sidebarOpen = useSidebarStore((s) => s.open);

  const { messages: historyMessages, loading: historyLoading } = useChatHistory(id);

  // Stream state lives in the Zustand store so it survives page navigation.
  // Use EMPTY_LIVE as the fallback — a stable reference — so Zustand doesn't
  // see a new array object every render and trigger an infinite re-render loop.
  const liveMessages = useChatStreamStore((s) => s.streams[id]?.liveMessages ?? EMPTY_LIVE);
  const isLoading = useChatStreamStore((s) => s.streams[id]?.isLoading ?? false);
  const toolEvents = useChatStreamStore((s) => s.streams[id]?.toolEvents ?? []);

  // Pull actions via getState() so this component doesn't subscribe to the
  // entire store (actions are stable references; no re-render risk).
  const { setLiveMessages, setIsLoading, setAbortController, setToolEvents, clearStream } =
    useChatStreamStore.getState();

  const [input, setInput] = useState("");
  const [selectedTools, setSelectedTools] = useState<ConversationTool[]>([]);
  const [selectedModel, setSelectedModelRaw] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("preferred-model") || "deepseek-v4-flash";
    }
    return "deepseek-v4-flash";
  });

  const setSelectedModel = useCallback((val: string) => {
    setSelectedModelRaw(val);
    localStorage.setItem("preferred-model", val);
  }, []);
  const [composerHeight, setComposerHeight] = useState(0);

  // Per-submission ref — tracks decoded citations during the active stream only.
  const streamCitationsRef = useRef<UICitation[] | null>(null);

  // On mount / chat switch: clear any stale live state unless a stream is
  // actively running for this conversation. This prevents leftover messages
  // from a previous visit being shown alongside freshly loaded history.
  useEffect(() => {
    const { getIsLoading, clearStream: clear } = useChatStreamStore.getState();
    if (!getIsLoading(id)) {
      clear(id);
    }
    // Always scroll to bottom when opening/switching a conversation.
    atBottomRef.current = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const toggleTool = useCallback((tool: ConversationTool) => {
    setSelectedTools((prev) =>
      prev.includes(tool)
        ? prev.filter((currentTool) => currentTool !== tool)
        : [...prev, tool]
    );
  }, []);

  const handleSubmit = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: UIMessage = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
    };

    atBottomRef.current = true;  // set before mutations so scroll effect sees it immediately
    setLiveMessages(id, (prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(id, true);
    streamCitationsRef.current = null;
    setToolEvents(id, () => []);

    // Placeholder for the assistant reply
    const assistantMessageId = (Date.now() + 1).toString();
    setLiveMessages(id, (prev) => [
      ...prev,
      { id: assistantMessageId, role: "assistant", content: "", citations: [] },
    ]);

    let fullContent = "";
    let reasoningContent = "";

    try {
      const traceRequest: ConversationTraceRequest = {
        chatId: id,
        message: userMessage.content,
        ...(selectedTools.length > 0 ? { tools: selectedTools } : {}),
        model: selectedModel,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };

      const ac = await streamApi(
        API_ROUTES.CONVERSATION_TRACES,
        traceRequest,
        (chunk) => {
          // Parse the stream chunk format: 0:"content"\n or d:{...}\n or 3:"error"\n or t:{...}\n or m:{...}\n or r:"...\"\n
          const match = chunk.match(/^(0|3|d|t|m|r):(.*)$/);
          if (!match) return;

          const [, type, rawContent] = match;

          if (type === "r") {
            let rc = rawContent;
            if (rc.startsWith('"') && rc.endsWith('"')) {
              rc = rc.slice(1, -1);
            }
            rc = rc.replace(/\\\\|\\"|\\n|\\r/g, (m) => {
              switch (m) {
                case '\\\\': return '\\';
                case '\\"': return '"';
                case '\\n': return '\n';
                case '\\r': return '\r';
                default: return m;
              }
            });
            reasoningContent += rc;
            setLiveMessages(id, (prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, reasoningContent }
                  : msg
              )
            );
          } else if (type === "m") {
            try {
              const meta = JSON.parse(rawContent);
              streamCitationsRef.current = (meta?.context ?? []).map(
                (c: { content: string; metadata: Record<string, unknown> }, i: number) => ({
                  id: i + 1,
                  text: c.content,
                  metadata: c.metadata,
                })
              );
              // Update the assistant message with citations immediately
              setLiveMessages(id, (prev) =>
                prev.map((msg) =>
                  msg.id === assistantMessageId
                    ? { ...msg, citations: streamCitationsRef.current ?? msg.citations }
                    : msg
                )
              );
            } catch {
              // ignore malformed metadata
            }
          } else if (type === "0") {
            let content = rawContent;

            if (content.startsWith('"') && content.endsWith('"')) {
              content = content.slice(1, -1);
            }

            content = content.replace(/\\\\|\\"|\\n|\\r/g, (m) => {
              switch (m) {
                case '\\\\': return '\\';
                case '\\"': return '"';
                case '\\n': return '\n';
                case '\\r': return '\r';
                default: return m;
              }
            });

            fullContent += content;

            // Show raw content during streaming; citations are normalised
            // in onComplete after the stream finishes.
            let displayContent = stripThinkTags(fullContent);

            setLiveMessages(id, (prev) =>
              prev.map((msg) =>
                msg.id === assistantMessageId
                  ? { ...msg, content: displayContent }
                  : msg
              )
            );
          } else if (type === "3") {
            console.error("Stream error:", rawContent);
          } else if (type === "t") {
            try {
              const toolEvent: AgentToolEvent = JSON.parse(rawContent);
              if (toolEvent.event === "tool_start" || !toolEvent.tool_call_id) {
                setToolEvents(id, (prev) => [...prev, toolEvent]);
              } else {
                setToolEvents(id, (prev) =>
                  prev.map((ev) =>
                    ev.tool_call_id === toolEvent.tool_call_id && ev.event === "tool_start"
                      ? { ...ev, event: toolEvent.event, output_summary: toolEvent.output_summary, error: toolEvent.error }
                      : ev
                  )
                );
              }
            } catch {
              // ignore malformed tool events
            }
          } else if (type === "d") {
            try {
              const data = JSON.parse(rawContent);
              if (data.finishReason === "stop" || data.finishReason === "error") {
                setIsLoading(id, false);
                setAbortController(id, null);
              }
            } catch {
              setIsLoading(id, false);
            }
          }
        },
        (error) => {
          console.error("Streaming error:", error);
          setIsLoading(id, false);
          setLiveMessages(id, (prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: `_Something went wrong — ${error?.message ?? "please try again."}_`,
                    citations: msg.citations,
                    toolEvents: msg.toolEvents,
                    reasoningContent: msg.reasoningContent,
                  }
                : msg
            )
          );
        },
        () => {
          setIsLoading(id, false);
          setAbortController(id, null);
          setLiveMessages(id, (prev) => {
            const assistantMsg = prev.find((msg) => msg.id === assistantMessageId);
            if (!assistantMsg) return prev;

            // Normalise citations after full content is available.
            const citations = streamCitationsRef.current ?? assistantMsg.citations ?? [];
            const citationCount = citations.length;
            let finalContent = stripThinkTags(fullContent);
            finalContent = normalizeCitationSyntax(finalContent);
            finalContent = removeOrphanCitations(finalContent, citationCount);

            return prev.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: finalContent,
                    citations: citationCount > 0 ? citations : msg.citations,
                    toolEvents: msg.toolEvents,
                    reasoningContent: msg.reasoningContent,
                  }
                : msg
            );
          });
        }
      );

      setAbortController(id, ac);
    } catch (error) {
      console.error("Failed to start stream:", error);
      setIsLoading(id, false);
    }
  // setLiveMessages / setIsLoading / setAbortController are stable Zustand actions
  // (from getState()), not reactive values — intentionally omitted from deps.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, isLoading, id, selectedTools, selectedModel]);

  const displayMessages = useMemo(() => {
    return [...historyMessages, ...liveMessages];
  }, [historyMessages, liveMessages]);

  // Hardcoded welcome message shown when conversation is empty (only after history has loaded)
  const welcomeMessage: UIMessage | null = useMemo(() => {
    if (historyLoading || displayMessages.length > 0) return null;

    return {
      id: 'welcome-message',
      role: 'assistant',
      content: "Welcome to your archaeological research assistant! 🏛️\n\nI have access to your document stores and can help you:\n- Search and analyze archaeological documents\n- Query structured finding records\n- Discover patterns in settlement data\n\nStart by asking a question about your documents!",
      citations: [],
    };
  }, [displayMessages.length, historyLoading]);

  useEffect(() => {
    openSidebar();
  }, [openSidebar]);

  const scrollToBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  const handleScrollContainer = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  // Scroll on every displayMessages change (including streaming content growth),
  // but only if the user is already near the bottom.
  useEffect(() => {
    if (atBottomRef.current) scrollToBottom();
  }, [displayMessages, scrollToBottom]);

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;

    const updateComposerHeight = () => {
      setComposerHeight(composer.offsetHeight);
    };

    updateComposerHeight();

    const observer = new ResizeObserver(updateComposerHeight);
    observer.observe(composer);
    window.addEventListener("resize", updateComposerHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateComposerHeight);
    };
  }, []);

  return (
    <UserWorkspaceLayout>
      <div className="relative flex h-[calc(100dvh-8rem)] min-h-0 flex-col overflow-hidden">
        <div
          ref={scrollContainerRef}
          onScroll={handleScrollContainer}
          className="flex-1 space-y-4 overflow-y-auto px-4 pt-4"
          style={{ paddingBottom: composerHeight > 0 ? composerHeight + 32 : 240 }}
        >
          {/* Show welcome message when conversation is empty */}
          {welcomeMessage && (
            <div key={welcomeMessage.id} className="flex space-x-2">
              <RobotIcon className="h-8 w-8 pt-2" />
              <div className="max-w-[80%] px-4 py-2">
                <Response
                  markdown={welcomeMessage.content}
                  citations={welcomeMessage.citations}
                />
              </div>
            </div>
          )}

          {/* Show conversation messages */}
          {(() => {
            const lastAssistantIdx = displayMessages.reduce(
              (last, m, i) => (m.role === "assistant" ? i : last), -1
            );

            return displayMessages.map((message, idx) => {
              if (message.role === "assistant") {
                const isLastAssistant = idx === lastAssistantIdx;
                const isEmptyPlaceholder = !message.content && isLoading && isLastAssistant;

                if (!message.content && !isEmptyPlaceholder) return null;

                const displayEvents: AgentToolEvent[] = isLastAssistant && toolEvents.length > 0
                  ? toolEvents
                  : (message.toolEvents ?? []);

                return (
                <div key={message.id} className="flex space-x-2">
                  <RobotIcon className="h-8 w-8 pt-2 shrink-0" />
                  <div className="max-w-[80%] min-w-0">
                    {displayEvents.length > 0 && (
                      <ToolExecutionPanel
                        events={displayEvents}
                        active={isLoading && isLastAssistant}
                      />
                    )}
                    {message.reasoningContent && (
                      <ReasoningPanel reasoning={message.reasoningContent} />
                    )}
                    {message.content ? (
                      <div className="px-4 py-2">
                        <Response
                          markdown={message.content}
                          citations={message.citations}
                        />
                      </div>
                    ) : (
                      <div className="px-4 py-2 flex items-center space-x-1">
                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:150ms]" />
                        <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:300ms]" />
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div key={message.id} className="flex justify-end space-x-2">
                <div className="bg-primary text-primary-foreground px-4 py-2 rounded-lg">
                  {message.content}
                </div>
                <UserCircleIcon className="h-8 w-8" />
              </div>
            );
          })})()}

          <div className="h-2" />
        </div>

        <div
          ref={composerRef}
          className={cn(
            "fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur supports-[backdrop-filter]:bg-background/80",
            sidebarOpen ? "lg:left-64" : "lg:left-0"
          )}
        >
          <form
            onSubmit={handleSubmit}
            className="px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 sm:px-6 lg:px-8"
          >
            <div className="mb-3 flex flex-wrap gap-2">
              {TOOL_SHORTCUTS.map((tool) => {
                const isSelected = selectedTools.includes(tool.value);

                return (
                  <button
                    key={tool.value}
                    type="button"
                    onClick={() => toggleTool(tool.value)}
                    aria-pressed={isSelected}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      isSelected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    {tool.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-md border bg-background">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Enter your question here."
                rows={1}
                className="w-full resize-none rounded-t-md border-0 bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
              />
              <div className="flex items-center justify-end rounded-b-md px-2 pb-2">
                <div className="flex items-center gap-2">
                  <ModelSelector value={selectedModel} onChange={setSelectedModel} />

                  <button
                    type="submit"
                    disabled={!input.trim() || isLoading}
                    className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-50"
                  >
                    <PaperAirplaneIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>
    </UserWorkspaceLayout>
  );
}
