"use client";

import { useRef } from "react";

import { cn } from "@/lib/utils";

import { DOC_LABEL, type Doc } from "./question-document";

/**
 * Question / Mark scheme / Solution as tabs. Arrow keys move between them
 * (the WAI tabs pattern). `variant="bar"` is the phone's bottom bar.
 */
export function DocTabs({
  docs,
  value,
  onChange,
  label,
  panelId,
  variant = "inline",
}: {
  docs: Doc[];
  value: Doc;
  onChange: (doc: Doc) => void;
  label: string;
  panelId: string;
  variant?: "inline" | "bar";
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn("flex", variant === "bar" ? "w-full" : "gap-1 border-b border-line")}
      onKeyDown={(e) => {
        const i = docs.indexOf(value);
        const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = docs[(i + step + docs.length) % docs.length];
        onChange(next);
        refs.current[docs.indexOf(next)]?.focus();
      }}
    >
      {docs.map((d, i) => {
        const on = d === value;
        return (
          <button
            key={d}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={panelId}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(d)}
            className={cn(
              "relative flex h-12 items-center justify-center px-4 text-[15px] font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
              variant === "bar" && "h-14 flex-1 px-1",
              on ? "text-brand" : "text-ink-muted hover:text-ink",
            )}
          >
            {DOC_LABEL[d]}
            {on && (
              <span
                aria-hidden
                className={cn("absolute inset-x-3 h-[3px] rounded-full bg-brand", variant === "bar" ? "top-0" : "-bottom-px")}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
