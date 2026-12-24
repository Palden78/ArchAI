"use client";

import { useState } from "react";
import { AgentToolEvent } from "@/types/chat";
import { cn } from "@/helpers/core";
import { ChevronDownIcon, ChevronRightIcon } from "@heroicons/react/24/solid";

const TOOL_LABELS: Record<string, string> = {
  search_document_store: "Searching documents",
  search_findings: "Querying findings database",
  search_online: "Searching online",
  browse_document_metadata: "Browsing metadata",
  get_current_datetime: "Getting current time",
};

function toolLabel(tool: string): string {
  return TOOL_LABELS[tool] ?? tool;
}

function isLongContent(text: string | undefined): boolean {
  if (!text) return false;
  return text.length > 80 || text.includes("\n");
}

export function ToolExecutionPanel({
  events,
  active = false,
}: {
  events: AgentToolEvent[];
  active?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

  if (events.length === 0) return null;

  return (
    <div className="my-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        {collapsed ? (
          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronDownIcon className="h-3.5 w-3.5 shrink-0" />
        )}
        Agent steps ({events.length})
      </button>

      {!collapsed && (
        <div className="mt-1.5 space-y-0.5">
          {events.map((ev, i) => (
            <ToolEventRow key={ev.tool_call_id ?? i} event={ev} active={active} />
          ))}
        </div>
      )}
    </div>
  );
}

function ToolEventRow({ event, active }: { event: AgentToolEvent; active: boolean }) {
  const [expanded, setExpanded] = useState(false);

  const isRunning = event.event === "tool_start" && active;
  const isError = event.event === "tool_error";
  const hasResult = event.event === "tool_end" || event.event === "tool_error";

  const detailContent =
    event.event === "tool_error"
      ? event.error
      : event.event === "tool_end"
        ? event.output_summary
        : undefined;

  const longDetail = isLongContent(detailContent);
  const longInput = isLongContent(event.input);

  const showInput = event.tool === "search_document_store" || event.tool === "search_findings";
  const showInputInline = !isRunning && !longInput;

  return (
    <div
      className={cn(
        "rounded px-2 py-1 text-sm",
        isError && "bg-destructive/5 text-destructive"
      )}
    >
      <div className="flex items-start gap-2 min-w-0">
        <span className="mt-0.5 shrink-0 text-xs">
          {isRunning ? <Spinner /> : isError ? <Cross /> : <Check />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="font-medium">{toolLabel(event.tool)}</span>
          {hasResult && detailContent && !longDetail && (
            <span className="ml-1.5 text-xs text-muted-foreground">
              — {detailContent}
            </span>
          )}
          {isRunning && showInput && event.input && (
            <span className="ml-1.5 text-xs text-muted-foreground">
              — {longInput ? event.input.slice(0, 80) + "..." : event.input}
            </span>
          )}
          {showInputInline && showInput && event.input && (
            <span className="ml-1.5 text-xs text-muted-foreground">
              — {event.input}
            </span>
          )}
        </span>
        {(longDetail || longInput) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-1 ml-5 space-y-1 text-xs text-muted-foreground">
          {showInput && event.input && longInput && (
            <div className="whitespace-pre-wrap break-all rounded bg-muted/50 px-2 py-1">
              <span className="font-medium text-muted-foreground/70">Input: </span>
              {event.input}
            </div>
          )}
          {hasResult && detailContent && longDetail && (
            <div className="whitespace-pre-wrap break-all rounded bg-muted/50 px-2 py-1">
              <span className="font-medium text-muted-foreground/70">
                {isError ? "Error: " : "Result: "}
              </span>
              {detailContent}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg
      className="h-3.5 w-3.5 animate-spin text-primary"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function Check() {
  return (
    <svg
      className="h-3.5 w-3.5 text-green-600"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2.5"
      stroke="currentColor"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function Cross() {
  return (
    <svg
      className="h-3.5 w-3.5 text-destructive"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth="2"
      stroke="currentColor"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
