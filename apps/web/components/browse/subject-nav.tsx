"use client";

import { useState } from "react";

import { Chip, Code } from "@/components/ds/chip";
import type { QualificationGroup } from "@/lib/api";
import { subjectHref } from "@/lib/paper-format";
import { cn } from "@/lib/utils";

import { QueryLink } from "./query-link";

function withPapers(groups: QualificationGroup[]) {
  return groups.filter((g) => g.paperCount > 0);
}

/** O Level / IGCSE / A Level as a segmented control (DesktopBrowse board). */
export function QualificationSwitch({
  groups,
  value,
  onChange,
}: {
  groups: QualificationGroup[];
  value: string;
  onChange: (qualification: string) => void;
}) {
  const list = withPapers(groups);
  if (list.length < 2) return null;
  return (
    <div role="group" aria-label="Qualification" className="flex gap-1 rounded-[12px] bg-brand-tint p-1">
      {list.map((g) => {
        const on = g.qualification === value;
        return (
          <button
            key={g.qualification}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(g.qualification)}
            className={cn(
              "h-10 flex-1 rounded-[10px] px-2 text-sm font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
              on ? "bg-page text-ink" : "text-brand hover:bg-chip",
            )}
          >
            {g.qualification}
          </button>
        );
      })}
    </div>
  );
}

/** One qualification's subjects: the chosen one filled, pinned ones marked. */
export function SubjectList({
  group,
  current,
  pinned,
}: {
  group: QualificationGroup | undefined;
  current: string;
  pinned: string[];
}) {
  return (
    <ul className="grid gap-1">
      {(group?.subjects ?? [])
        .filter((s) => s.paperCount > 0)
        .map((s) => {
          const on = s.code === current;
          return (
            <li key={s.code}>
              <QueryLink
                href={subjectHref(s.code)}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-[15px] font-semibold",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  on ? "bg-brand text-page" : "text-ink hover:bg-chip",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{s.title}</span>
                {pinned.includes(s.code) && <PinIcon className={on ? "text-page" : "text-ink-muted"} label="Pinned" />}
                <Code className={on ? "text-page" : "text-ink-muted"}>{s.code}</Code>
              </QueryLink>
            </li>
          );
        })}
    </ul>
  );
}

export function PinIcon({ className, filled = false, label }: { className?: string; filled?: boolean; label?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z" />
      <path d="M12 14v6" />
    </svg>
  );
}

/** The phone version: qualification chips, then subject rows by code. */
export function SubjectPicker({ groups }: { groups: QualificationGroup[] }) {
  const list = withPapers(groups);
  const [picked, setPicked] = useState<string | null>(null);
  const qualification = picked ?? list[0]?.qualification ?? "";
  const group = list.find((g) => g.qualification === qualification);

  return (
    <section aria-labelledby="all-subjects-h">
      <h2 id="all-subjects-h" className="text-lg font-semibold text-ink">
        All subjects
      </h2>
      {list.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Qualification">
          {list.map((g) => (
            <Chip key={g.qualification} selected={g.qualification === qualification} onClick={() => setPicked(g.qualification)}>
              {g.qualification}
            </Chip>
          ))}
        </div>
      )}
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {(group?.subjects ?? [])
          .filter((s) => s.paperCount > 0)
          .map((s) => (
            <li key={s.code}>
              <QueryLink
                href={subjectHref(s.code)}
                className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span className="flex-1 text-[16px] font-semibold text-ink">{s.title}</span>
                <Code className="text-ink-muted">{s.code}</Code>
                <span className="w-20 text-right text-sm text-ink-muted">
                  {s.paperCount} paper{s.paperCount === 1 ? "" : "s"}
                </span>
              </QueryLink>
            </li>
          ))}
      </ul>
    </section>
  );
}
