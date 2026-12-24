import React, { FC, useMemo, useEffect, useState, useRef } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import * as Popover from "@radix-ui/react-popover";

import { UICitation } from "@/types/chat";

const DOC_METADATA_LABEL: Record<string, string> = {
  documentName: "Document",
  collectionName: "Collection",
  pageNumber: "Page",
  sites: "Sites",
  period: "Period",
  cultures: "Cultures",
  excavation_context: "Excavation Context",
  grobid_status: "GROBID Status",
};

const DOC_METADATA_HIDDEN = new Set(["documentId", "file_directory", "source"]);
const DOC_METADATA_ORDER = ["documentName", "collectionName", "pageNumber", "sites", "period", "cultures", "excavation_context"];

function CitationPopoverContent({ citation }: { citation: UICitation }) {
  const source = citation.metadata.source as string | undefined;

  // ── Online source ────────────────────────────────────────────────────────
  if (source === "online") {
    return (
      <div className="w-[480px] max-h-96 overflow-y-auto rounded-xl border bg-background shadow-xl p-4 space-y-3 text-sm">
        <div className="flex items-center gap-2 pb-2 border-b">
          <span className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold shrink-0">{citation.id}</span>
          <span className="font-semibold text-foreground truncate">{citation.metadata.title || "Online Source"}</span>
        </div>
        {citation.metadata.url && (
          <a href={String(citation.metadata.url)} target="_blank" rel="noopener noreferrer"
            className="block text-xs text-blue-500 hover:underline break-all">
            {String(citation.metadata.url)}
          </a>
        )}
        <div className="pt-2 border-t">
          <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{citation.text || "No excerpt available"}</p>
        </div>
      </div>
    );
  }

  // ── Finding records ──────────────────────────────────────────────────────
  if (source === "find_record") {
    const rows: Record<string, unknown>[] = (() => {
      try { return JSON.parse(citation.text); } catch { return []; }
    })();
    return (
      <div className="w-[480px] max-h-96 overflow-y-auto rounded-xl border bg-background shadow-xl p-4 space-y-3 text-sm">
        <div className="flex items-center gap-2 pb-2 border-b">
          <span className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold shrink-0">{citation.id}</span>
          <span className="font-semibold text-foreground">Finding Records</span>
          {citation.metadata.rowCount != null && (
            <span className="ml-auto text-xs text-muted-foreground">{String(citation.metadata.rowCount)} row(s)</span>
          )}
        </div>
        {rows.length > 0 ? (
          <div className="space-y-2">
            {rows.slice(0, 5).map((row, i) => (
              <div key={i} className="rounded-lg bg-muted/40 px-3 py-2 font-mono text-xs break-all">
                {Object.entries(row).map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <span className="text-muted-foreground shrink-0">{k}:</span>
                    <span>{String(v ?? "—")}</span>
                  </div>
                ))}
              </div>
            ))}
            {rows.length > 5 && (
              <p className="text-xs text-muted-foreground">+{rows.length - 5} more rows</p>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">No rows available</p>
        )}
      </div>
    );
  }

  // ── Document store (default) ─────────────────────────────────────────────
  const orderedEntries = [
    ...DOC_METADATA_ORDER
      .filter(k => !DOC_METADATA_HIDDEN.has(k) && citation.metadata[k] != null && citation.metadata[k] !== "")
      .map(k => [k, citation.metadata[k]] as [string, unknown]),
    ...Object.entries(citation.metadata)
      .filter(([k, v]) => !DOC_METADATA_HIDDEN.has(k) && !DOC_METADATA_ORDER.includes(k) && v != null && v !== ""),
  ];

  return (
    <div className="w-[480px] max-h-96 overflow-y-auto rounded-xl border bg-background shadow-xl p-4 space-y-3 text-sm">
      <div className="flex items-center gap-2 pb-2 border-b">
        <span className="flex items-center justify-center w-6 h-6 rounded-md bg-primary/10 text-primary text-xs font-bold shrink-0">{citation.id}</span>
        <span className="font-semibold text-foreground truncate">
          {citation.metadata.documentName || `Citation ${citation.id}`}
        </span>
      </div>
      {orderedEntries.length > 0 && (
        <div className="space-y-1.5">
          {orderedEntries.map(([key, value]) => (
            <div key={key} className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-28">{DOC_METADATA_LABEL[key] ?? key}:</span>
              <span className="text-foreground break-words flex-1">{String(value)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="pt-2 border-t">
        <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">{citation.text || "No excerpt available"}</p>
      </div>
    </div>
  );
}

// Chat response component displays the citations and response
export const Response: FC<{
  markdown: string;
  citations?: UICitation[];
}> = ({ markdown, citations = [] }) => {

  const renderedMarkdown = useMemo(() => {
    if (!markdown) return "";

    let transformed = markdown;
    transformed = transformed.replace(/<think>[\s\S]*?<\/think>/gi, "");
    const openIdx = transformed.search(/<think>/i);
    if (openIdx !== -1) {
      transformed = transformed.slice(0, openIdx);
    }
    // Convert LaTeX delimiters to remark-math compatible form
    transformed = transformed.replace(/\\\[([\s\S]*?)\\\]/g, (_: string, math: string) => `$$${math}$$`);
    transformed = transformed.replace(/\\\(([\s\S]*?)\\\)/g, (_: string, math: string) => `$${math}$`);
    return transformed;
  }, [markdown]);

  const CitationLink = useMemo(
    () =>
      (
        props: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
          children?: React.ReactNode;
        }
      ) => {
        const [open, setOpen] = useState(false);
        const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

        const citationId = props.href?.match(/^(\d+)$/)?.[1];
        const citation = citationId ? citations[parseInt(citationId) - 1] : null;

        const handleMouseEnter = () => {
          if (closeTimer.current) clearTimeout(closeTimer.current);
          setOpen(true);
        };

        const handleMouseLeave = () => {
          closeTimer.current = setTimeout(() => setOpen(false), 120);
        };

        if (!citation) {
          return (
            <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium text-muted-foreground bg-muted rounded">
              [{props.href}]
            </span>
          );
        }

        return (
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger asChild>
              <a
                href="#"
                role="button"
                tabIndex={0}
                className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium text-muted-foreground bg-muted rounded hover:bg-muted/70 transition-colors cursor-pointer no-underline"
                onClick={(e) => e.preventDefault()}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                [{citationId}]
              </a>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                side="top"
                align="center"
                sideOffset={6}
                collisionPadding={12}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                className="z-50 animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
              >
                <CitationPopoverContent citation={citation} />
                <Popover.Arrow className="fill-border" />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        );
      },
    [citations]
  );

  if (!markdown) {
    return (
      <div className="flex flex-col gap-2">
        <div className="max-w-sm h-4 animate-pulse rounded-md bg-muted" />
        <div className="max-w-sm h-4 animate-pulse rounded-md bg-muted" />
        <div className="max-w-sm h-4 animate-pulse rounded-md bg-muted" />
        <div className="max-w-sm h-4 animate-pulse rounded-md bg-muted" />
        <div className="max-w-sm h-4 animate-pulse rounded-md bg-muted" />
      </div>
    );
  }

  return (
    <div className="prose prose-sm max-w-full">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
        components={{
          a: CitationLink,
        }}
      >
        {renderedMarkdown}
      </Markdown>
    </div>
  );
};
