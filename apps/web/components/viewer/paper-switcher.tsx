"use client";

import Link from "next/link";
import { useState } from "react";

import { PressButton } from "@/components/ds/press-button";
import type { Paper } from "@/lib/api";
import { byNewest, printedCode, subjectHref } from "@/lib/paper-format";
import { cn } from "@/lib/utils";

/* =====================================================================
   "Switch paper" (docs/design/boards/Switch.dc.html): another paper of
   the same subject, picked by Year, Session, Paper and Variant. The phone
   shows it in a bottom sheet from the title, the desktop in a popover;
   both render this body.

   Picking a value keeps it and keeps every other choice that still
   exists with it. A choice that no longer exists moves to the first one
   that does, and a note says so, so the selection is always a real paper.
   ===================================================================== */

type Facet = "year" | "session" | "paper" | "variant";
type Draft = Record<Facet, string>;

const FACETS: Facet[] = ["year", "session", "paper", "variant"];
const FACET_NAME: Record<Facet, string> = { year: "Year", session: "Session", paper: "Paper", variant: "Variant" };
const SESSION_ORDER = ["F/M", "M/J", "O/N"];

const valueOf = (p: Paper, f: Facet) => (f === "year" ? String(p.year) : p[f]);
const draftOf = (p: Paper): Draft => ({ year: String(p.year), session: p.session, paper: p.paper, variant: p.variant });
const optionLabel = (f: Facet, v: string) => (f === "paper" ? `Paper ${v}` : v);
const noteLabel = (f: Facet, v: string) => (f === "year" || f === "session" ? v : `${FACET_NAME[f]} ${v}`);

/** Every value of one facet across the subject, in reading order. */
function optionsFor(papers: Paper[], f: Facet): string[] {
  const values = [...new Set(papers.map((p) => valueOf(p, f)))];
  if (f === "year") return values.sort((a, b) => Number(b) - Number(a));
  if (f === "session") return values.sort((a, b) => SESSION_ORDER.indexOf(a) - SESSION_ORDER.indexOf(b));
  return values.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** The papers matching every facet above `f` in the draft. */
function matchingAbove(papers: Paper[], draft: Draft, f: Facet): Paper[] {
  const above = FACETS.slice(0, FACETS.indexOf(f));
  return papers.filter((p) => above.every((a) => valueOf(p, a) === draft[a]));
}

/**
 * Sets one facet and repairs the rest: the picked value stays, then each
 * other facet in order keeps its value if some paper still has it, and
 * otherwise takes the newest paper's. Returns the draft and what moved.
 */
function pick(papers: Paper[], draft: Draft, facet: Facet, value: string) {
  let pool = papers.filter((p) => valueOf(p, facet) === value).sort(byNewest);
  const next: Draft = { ...draft, [facet]: value };
  const moved: string[] = [];
  for (const f of FACETS) {
    if (f === facet || !pool.length) continue;
    if (!pool.some((p) => valueOf(p, f) === next[f])) {
      const to = valueOf(pool[0], f);
      if (next[f]) moved.push(`${noteLabel(f, next[f])} to ${noteLabel(f, to)}`);
      next[f] = to;
    }
    pool = pool.filter((p) => valueOf(p, f) === next[f]);
  }
  const note = moved.length
    ? `${moved.length > 1 ? "Those choices aren't" : "That choice isn't"} in ${noteLabel(facet, value)}, so it moved ${moved.join(" and ")}`
    : null;
  return { next, note };
}

export function PaperSwitcherBody({
  current,
  siblings,
  subjectTitle,
  qualification,
  onOpen,
}: {
  current: Paper;
  siblings: Paper[];
  subjectTitle: string;
  qualification?: string;
  onOpen: (paperKey: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(current));
  const [note, setNote] = useState<string | null>(null);

  const chosen = siblings.find((p) => FACETS.every((f) => valueOf(p, f) === draft[f]));
  const onCurrent = chosen?.paperKey === current.paperKey;

  const choose = (f: Facet, v: string) => {
    const { next, note } = pick(siblings, draft, f, v);
    setDraft(next);
    setNote(note);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex items-center gap-3 rounded-[12px] bg-chip px-4 py-3">
        <p className="min-w-0 flex-1 truncate text-[15px] text-ink">
          <span className="font-semibold">{subjectTitle}</span>{" "}
          <span className="text-ink-muted">
            {current.subjectCode}
            {qualification && ` · ${qualification}`}
          </span>
        </p>
        <Link
          href={subjectHref(current.subjectCode)}
          className="shrink-0 rounded-md px-1 text-[15px] font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-brand"
        >
          Change
        </Link>
      </div>

      {FACETS.map((f) => {
        const options = optionsFor(siblings, f);
        // A subject without variants (or with one paper) has nothing to pick here.
        if (options.length < 2) return null;
        const available = new Set(matchingAbove(siblings, draft, f).map((p) => valueOf(p, f)));
        return (
          <fieldset key={f}>
            <legend className="mb-2 text-sm font-semibold text-ink-muted">{FACET_NAME[f]}</legend>
            <div className="flex flex-wrap gap-2">
              {options.map((v) => {
                const on = draft[f] === v;
                const missing = f !== "year" && !available.has(v);
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    disabled={missing}
                    title={missing ? `Not in this ${f === "session" ? "year" : "session"}` : undefined}
                    onClick={() => choose(f, v)}
                    className={cn(
                      "h-12 min-w-14 rounded-[12px] px-4 text-[16px] font-semibold tabular-nums transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                      on ? "bg-brand text-page" : "bg-chip text-brand hover:bg-brand-tint",
                      missing && "opacity-40",
                    )}
                  >
                    {optionLabel(f, v)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <p aria-live="polite" className={cn("text-sm text-ink-muted", !note && "sr-only")}>
        {note ?? ""}
      </p>

      <PressButton
        className="w-full"
        disabled={!chosen || onCurrent}
        onClick={() => chosen && onOpen(chosen.paperKey)}
      >
        {onCurrent ? "You're on this paper" : chosen ? `Open ${printedCode(chosen)}` : "No such paper"}
      </PressButton>
    </div>
  );
}
