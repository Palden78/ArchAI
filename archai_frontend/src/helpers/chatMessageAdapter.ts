import { Message as SDKMessage } from "ai/react";
import { UIMessage, UICitation } from "@/types/chat";

const RESPONSE_MARKER = "__META_FINISHED_RESPONSE_BEGIN";

type EncodedContext = {
  chatId: number;
  context: Array<{
    content: string;
    metadata: Record<string, any>;
  }>;
  generatedAt: string;
};

function mapRole(sdkRole: SDKMessage['role']): UIMessage['role'] {
  switch (sdkRole) {
    case 'user':
      return 'user';
    case 'assistant':
    case 'system':
    case 'data':
      return 'assistant';
    default:
      return 'assistant'; // fallback for any unexpected roles
  }
}

export function adaptMessageForUI(message: SDKMessage): UIMessage {
  const mappedRole = mapRole(message.role);
  const base: UIMessage = {
    id: message.id ?? crypto.randomUUID(),
    role: mappedRole,
    content: message.content ?? "",
  };

  if (message.role !== "assistant" || !message.content) {
    return base;
  }

  if (!message.content.includes(RESPONSE_MARKER)) {
    return base;
  }

  try {
    const [encodedContext, responseText] =
      message.content.split(RESPONSE_MARKER);

    let decoded: EncodedContext | null = null;
    if (encodedContext) {
      // Convert URL-safe base64 to standard base64
      let base64 = encodedContext.trim()
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      // Add padding if needed
      const pad = base64.length % 4;
      if (pad) {
        base64 += '='.repeat(4 - pad);
      }

      decoded = JSON.parse(atob(base64));
    }

    const citations: UICitation[] =
      decoded?.context.map((c, index) => ({
        id: index + 1,
        text: c.content,
        metadata: c.metadata,
      })) ?? [];

    // Normalize citation syntax and remove orphan citations (links without corresponding metadata)
    let normalizedContent = normalizeCitationSyntax(responseText?.trim() ?? "");
    normalizedContent = removeOrphanCitations(normalizedContent, citations.length);

    return {
      ...base,
      content: normalizedContent,
      citations,
    };
  } catch (error) {
    console.error("Failed to adapt message:", error);
    return base;
  }
}

/**
 * Normalizes malformed citation syntax produced by LLMs
 * Converts [citation:1] to [1](1) for proper markdown link rendering
 */
export function normalizeCitationSyntax(text: string): string {
  return text
    .replace(/\[\[([cC])itation/g, "[citation")  // [[citation:1]] → [citation:1]
    .replace(/[cC]itation:(\d+)]]/g, "$1]")      // citation:1]] → 1]
    .replace(/\[\[([cC]itation:\d+)]](?!])/g, "[$1]")  // [[citation:1]] → [citation:1]
    .replace(/\[[cC]itation:(\d+)]/g, "[$1]($1)")  // [citation:1] → [1](1)
    .replace(/\[[cC]itation\s+(\d+)]/g, "[$1]($1)")  // [citation 1] → [1](1)
    .replace(/\[(\d+)]\s*\[([cC]itation)/g, "[$1]($1)");  // [1] [citation → [1](1)
}

/**
 * Removes citation markdown links that don't have corresponding citation metadata
 * Converts [1](1) back to plain text if citation ID > total citations available
 */
export function removeOrphanCitations(text: string, totalCitations: number): string {
  const citationPattern = /\[(\d+)]\(\1\)/g;

  if (totalCitations === 0) {
    // Remove all citation links [1](1), [2](2), etc.
    return text.replace(citationPattern, "");
  }

  // Remove citation links with IDs greater than the number of available citations
  return text.replace(citationPattern, (match, citationId) => {
    const id = parseInt(citationId);
    if (id > totalCitations) {
      return "";
    }
    return match;
  });
}
