"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/solid";
import { cn } from "@/helpers/core";

const MODELS = [
  {
    value: "deepseek-v4-pro",
    label: "DeepSeek V4 Pro",
    group: "DeepSeek",
  },
  {
    value: "deepseek-v4-flash",
    label: "DeepSeek V4 Flash",
    group: "DeepSeek",
  },
  {
    value: "qwen3.6-max-preview",
    label: "Qwen3.6 Max (Preview)",
    group: "Qwen",
  },
  {
    value: "qwen3.6-max-preview:thinking",
    label: "Qwen3.6 Max (Preview) + Think",
    group: "Qwen",
  },
  {
    value: "qwen3.6-plus",
    label: "Qwen3.6 Plus",
    group: "Qwen",
  },
  {
    value: "qwen3.6-plus:thinking",
    label: "Qwen3.6 Plus + Think",
    group: "Qwen",
  },
] as const;

export function ModelSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selected = MODELS.find((m) => m.value === value);
  const groups = [...new Set(MODELS.map((m) => m.group))];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent transition-colors"
      >
        <span className="leading-none">{selected?.label ?? value}</span>
        <ChevronDownIcon
          className={cn("h-3 w-3 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div className="absolute bottom-full right-0 mb-1 w-56 rounded-lg border bg-background shadow-lg py-1 z-50">
          {groups.map((group) => (
            <div key={group}>
              <div className="px-3 py-1 text-[10px] font-semibold uppercase text-muted-foreground/60 tracking-wider">
                {group}
              </div>
              {MODELS.filter((m) => m.group === group).map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    onChange(m.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center px-3 py-1.5 text-xs text-left transition-colors",
                    m.value === value
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
