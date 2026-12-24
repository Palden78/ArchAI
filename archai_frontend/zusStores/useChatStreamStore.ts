import { create } from "zustand";
import { UIMessage, AgentToolEvent } from "@/types/chat";

interface ConvStream {
  liveMessages: UIMessage[];
  isLoading: boolean;
  abortController: AbortController | null;
  toolEvents: AgentToolEvent[];
}

const DEFAULT_STREAM: ConvStream = {
  liveMessages: [],
  isLoading: false,
  abortController: null,
  toolEvents: [],
};

interface ChatStreamStore {
  streams: Record<number, ConvStream>;

  getLiveMessages: (id: number) => UIMessage[];
  getIsLoading: (id: number) => boolean;

  setLiveMessages: (
    id: number,
    updater: (prev: UIMessage[]) => UIMessage[]
  ) => void;
  setIsLoading: (id: number, value: boolean) => void;
  setAbortController: (id: number, ac: AbortController | null) => void;

  getToolEvents: (id: number) => AgentToolEvent[];
  setToolEvents: (
    id: number,
    updater: (prev: AgentToolEvent[]) => AgentToolEvent[]
  ) => void;

  /** Abort any running stream and wipe live state for the conversation. */
  clearStream: (id: number) => void;
}

export const useChatStreamStore = create<ChatStreamStore>((set, get) => ({
  streams: {},

  getLiveMessages: (id) => get().streams[id]?.liveMessages ?? [],
  getIsLoading: (id) => get().streams[id]?.isLoading ?? false,

  setLiveMessages: (id, updater) =>
    set((s) => {
      const cur = s.streams[id] ?? DEFAULT_STREAM;
      return {
        streams: {
          ...s.streams,
          [id]: { ...cur, liveMessages: updater(cur.liveMessages) },
        },
      };
    }),

  setIsLoading: (id, value) =>
    set((s) => ({
      streams: {
        ...s.streams,
        [id]: { ...(s.streams[id] ?? DEFAULT_STREAM), isLoading: value },
      },
    })),

  setAbortController: (id, ac) =>
    set((s) => ({
      streams: {
        ...s.streams,
        [id]: { ...(s.streams[id] ?? DEFAULT_STREAM), abortController: ac },
      },
    })),

  getToolEvents: (id) => get().streams[id]?.toolEvents ?? [],

  setToolEvents: (id, updater) =>
    set((s) => {
      const cur = s.streams[id] ?? DEFAULT_STREAM;
      return {
        streams: {
          ...s.streams,
          [id]: { ...cur, toolEvents: updater(cur.toolEvents) },
        },
      };
    }),

  clearStream: (id) => {
    const ac = get().streams[id]?.abortController;
    if (ac) ac.abort();
    set((s) => ({
      streams: {
        ...s.streams,
        [id]: { ...DEFAULT_STREAM },
      },
    }));
  },
}));
