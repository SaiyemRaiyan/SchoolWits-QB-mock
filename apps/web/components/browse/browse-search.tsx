"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";

import { Code } from "@/components/ds/chip";
import { pushQuery } from "@/hooks/use-url-state";
import type { Paper, Syllabus } from "@/lib/api";
import { paperHref, paperName, readPaperCode, sessionLabel, subjectHref } from "@/lib/paper-format";
import { cn } from "@/lib/utils";

type Suggestion = { id: string; label: React.ReactNode; detail?: string; go: () => void };

/**
 * One box for three things: a subject ("physics", "5054"), a paper code
 * ("5054/42" opens it), and a search of the question text. Search is a
 * shortcut, not a filter (DESIGN.md): picking a suggestion goes there and
 * the box clears.
 */
export function BrowseSearch({
  papers,
  subjects,
  scopeCode,
  scopeTitle,
  onSearchText,
  size = "page",
  className,
}: {
  papers: Paper[];
  subjects: Syllabus[];
  /** The subject the page is on, so a text search can stay inside it. */
  scopeCode?: string;
  scopeTitle?: string;
  onSearchText: (text: string, withinSubject: boolean) => void;
  /** "bar" is the smaller box that sits in the top bar. */
  size?: "page" | "bar";
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const term = value.trim();
  const suggestions = useMemo<Suggestion[]>(() => {
    if (!term) return [];
    const out: Suggestion[] = [];
    const titleOf = (code: string) => subjects.find((s) => s.code === code)?.title ?? code;

    const jump = readPaperCode(term, papers);
    if (jump?.kind === "paper") {
      const p = jump.paper;
      out.push({
        id: "jump",
        label: (
          <>
            Open <Code>{p.paperKey}</Code>
          </>
        ),
        detail: `${titleOf(p.subjectCode)} · ${paperName(p)} · ${sessionLabel(p)}`,
        go: () => router.push(paperHref(p.paperKey)),
      });
    } else if (jump?.kind === "subject" && jump.paper) {
      const href = `${subjectHref(jump.code)}&paper=${jump.paper}`;
      out.push({
        id: "jump",
        label: (
          <>
            Paper {jump.paper} of <Code>{jump.code}</Code>
          </>
        ),
        detail: titleOf(jump.code),
        go: () => pushQuery(href),
      });
    }

    const lower = term.toLowerCase();
    subjects
      .filter((s) => s.paperCount > 0)
      .filter((s) => s.code.startsWith(lower) || s.title.toLowerCase().includes(lower))
      .slice(0, 5)
      .forEach((s) =>
        out.push({
          id: `s-${s.code}`,
          label: (
            <>
              {s.title} <Code className="text-ink-muted">{s.code}</Code>
            </>
          ),
          detail: s.qualification,
          go: () => pushQuery(subjectHref(s.code)),
        }),
      );

    if (term.length >= 3 && !jump) {
      if (scopeCode) {
        out.push({
          id: "text-in",
          label: <>Search questions for “{term}”</>,
          detail: `In ${scopeTitle ?? scopeCode}`,
          go: () => onSearchText(term, true),
        });
      }
      out.push({
        id: "text-all",
        label: <>Search questions for “{term}”</>,
        detail: "In every subject",
        go: () => onSearchText(term, false),
      });
    }
    return out;
  }, [term, papers, subjects, scopeCode, scopeTitle, router, onSearchText]);

  const pick = (s: Suggestion | undefined) => {
    if (!s) return;
    s.go();
    setValue("");
    setOpen(false);
  };

  const shown = open && suggestions.length > 0;
  const current = Math.min(active, suggestions.length - 1);

  return (
    <div className={cn("relative font-ui", className)}>
      <label htmlFor={`${listId}-input`} className="sr-only">
        Search subjects, paper codes or questions
      </label>
      <div
        className={cn(
          "flex items-center gap-3 rounded-[12px] border-edge bg-page px-4 focus-within:border-brand",
          size === "bar" ? "h-11 border" : "h-14 border-2",
        )}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-muted" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </svg>
        <input
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown ? `${listId}-${current}` : undefined}
          autoComplete="off"
          placeholder="Subject, code or words, e.g. 5054/42"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(i + 1, suggestions.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(suggestions[current]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted",
            size === "bar" ? "text-[15px]" : "text-[17px]",
          )}
        />
      </div>

      {shown && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-[12px] border border-edge bg-page py-1"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === current}
              // mousedown, not click: the input's blur would close the list first.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("flex min-h-12 cursor-pointer flex-col justify-center px-4 py-2", i === current && "bg-brand-tint")}
            >
              <span className="text-[15px] font-semibold text-ink">{s.label}</span>
              {s.detail && <span className="text-sm text-ink-muted">{s.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
