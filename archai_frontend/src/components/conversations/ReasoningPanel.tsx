"use client";

import { useState } from "react";
import { ChevronDownIcon, ChevronRightIcon } from "@heroicons/react/24/solid";

export function ReasoningPanel({ reasoning }: { reasoning: string }) {
  const [collapsed, setCollapsed] = useState(false);

  if (!reasoning) return null;

  return (
    <div className="my-2 rounded-lg border border-purple-200 bg-purple-50/50 px-3 py-2 dark:border-purple-800 dark:bg-purple-950/30">
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="flex w-full items-center gap-1.5 text-xs font-medium text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-purple-100 transition-colors"
      >
        {collapsed ? (
          <ChevronRightIcon className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <ChevronDownIcon className="h-3.5 w-3.5 shrink-0" />
        )}
        Thinking
      </button>

      {!collapsed && (
        <div className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
          {reasoning}
        </div>
      )}
    </div>
  );
}
