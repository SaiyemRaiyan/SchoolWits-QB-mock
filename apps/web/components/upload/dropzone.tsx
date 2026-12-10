"use client";

import { Check } from "lucide-react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** Kept for callers; every zone now looks the same (DESIGN.md: colour is
    for meaning only). A filled zone turns the "done" green. */
export type DropTone = "q" | "ms" | "pdf" | "fig";

type DropzoneProps = {
  id: string;
  title: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  icon: React.ReactNode;
  tone?: DropTone;
  /** What is in the box now, if anything. Turns the zone into a done state. */
  filled?: string | null;
  disabled?: boolean;
  onFiles: (files: FileList) => void;
};

/** Click or drop. The border and tint are the only affordances it needs. */
export function Dropzone({
  id,
  title,
  hint,
  accept,
  multiple,
  icon,
  filled,
  disabled,
  onFiles,
}: DropzoneProps) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      aria-label={`${title}. ${hint}`}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => !disabled && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), input.current?.click())}
      onDragEnter={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onFiles(e.dataTransfer.files);
      }}
      className={cn(
        "flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-[12px] border-2 border-dashed p-5 text-center text-ink transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        over ? "border-solid border-brand bg-brand-tint" : filled ? "border-solid border-ok bg-ok/5" : "border-edge hover:bg-chip",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <span
        className={cn(
          "flex size-11 items-center justify-center rounded-full",
          filled ? "bg-ok text-page" : "bg-brand-tint text-brand",
        )}
      >
        {filled ? <Check className="size-5" /> : icon}
      </span>
      <p className="text-[15px] font-semibold">{filled ? "Replace file" : title}</p>
      <p className="max-w-full truncate font-code text-[13px] text-ink-muted">
        {filled || hint}
      </p>
      <input
        ref={input}
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) onFiles(e.target.files);
          // Choosing the same file twice must still count as a change.
          e.target.value = "";
        }}
      />
    </div>
  );
}
