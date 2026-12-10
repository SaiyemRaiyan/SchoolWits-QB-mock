"use client";

import { useRef } from "react";

import { cn } from "@/lib/utils";

import { DOC_LABEL, type Doc } from "./question-document";

/**
 * Question / Mark scheme / Solution as tabs. Arrow keys move between them
 * (the WAI tabs pattern). A segmented control as in the boards;
 * `variant="bar"` is the phone's bottom bar, the chosen tab filled.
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
      className={cn(
        "flex gap-1 bg-brand-tint p-1",
        variant === "bar" ? "w-full rounded-[14px]" : "w-fit max-w-full overflow-x-auto rounded-[12px]",
      )}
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
              "flex h-10 shrink-0 items-center justify-center rounded-[10px] px-4 text-[15px] font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
              variant === "bar" && "h-12 flex-1 px-1 leading-tight",
              on
                ? variant === "bar"
                  ? "bg-brand text-page"
                  : "bg-page text-ink"
                : "text-brand hover:bg-chip",
            )}
          >
            {DOC_LABEL[d]}
          </button>
        );
      })}
    </div>
  );
}
