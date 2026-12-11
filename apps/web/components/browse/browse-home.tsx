"use client";

import NextLink from "next/link";
import { useMemo } from "react";

import { Code } from "@/components/ds/chip";
import { useReadingHistory } from "@/hooks/use-reading-history";
import type { Paper, QualificationGroup } from "@/lib/api";
import { paperHref, paperName, sessionLabel, subjectHref } from "@/lib/paper-format";
import { forgetRecent, type RecentPaper } from "@/lib/reading-history";

import { QueryLink as Link } from "./query-link";
import { SubjectPicker } from "./subject-nav";

type TitleOf = (code: string) => string;

/** Recent papers that still exist, newest first. */
export function useRecentPapers(papers: Paper[]) {
  const history = useReadingHistory();
  const byKey = useMemo(() => new Map(papers.map((p) => [p.paperKey, p])), [papers]);
  // A paper deleted since it was opened just drops out.
  const recent = history.recent
    .map((r) => ({ ...r, paper: byKey.get(r.paperKey) }))
    .filter((r): r is RecentPaper & { paper: Paper } => Boolean(r.paper));
  return { recent, pinned: history.pinned };
}

/** "Physics 5054 · O/N 24 P2": short enough for a chip. */
function shortLabel(p: Paper, titleOf: TitleOf) {
  return `${titleOf(p.subjectCode)} ${p.subjectCode} · ${p.session} ${String(p.year).slice(-2)} P${p.paper}`;
}

/**
 * "Continue where you left off" (DesktopBrowse board): the last paper and
 * question, the next few recent papers as chips, one round button to go on.
 */
export function ContinueCard({ papers, titleOf }: { papers: Paper[]; titleOf: TitleOf }) {
  const { recent } = useRecentPapers(papers);
  const [last, ...earlier] = recent;
  if (!last) return null;
  const href = paperHref(last.paperKey, last.question);

  return (
    <section aria-labelledby="continue-h" className="flex items-center gap-4 rounded-[16px] bg-brand-tint p-4 md:p-5">
      <div className="min-w-0 flex-1">
        <h2 id="continue-h" className="text-sm font-semibold text-brand">
          Continue where you left off
        </h2>
        <p className="mt-0.5 truncate text-[17px] font-semibold text-ink">
          {titleOf(last.paper.subjectCode)} {last.paper.subjectCode} · {sessionLabel(last.paper)} · {paperName(last.paper)}
        </p>
        <p className="text-sm text-ink-muted">Question {last.question}</p>
      </div>
      {earlier.length > 0 && (
        <ul className="hidden shrink-0 gap-2 xl:flex">
          {earlier.slice(0, 2).map((r) => (
            <li key={r.paperKey}>
              <NextLink
                href={paperHref(r.paperKey, r.question)}
                className="flex h-9 items-center rounded-full bg-page px-3 text-sm font-semibold text-brand hover:bg-chip"
              >
                {shortLabel(r.paper, titleOf)}
              </NextLink>
            </li>
          ))}
        </ul>
      )}
      <NextLink
        href={href}
        aria-label={`Continue ${titleOf(last.paper.subjectCode)}, question ${last.question}`}
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-page hover:bg-brand-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </NextLink>
    </section>
  );
}

/** Home state of Browse. On a wide screen the subject list is in the side column. */
export function BrowseHome({ papers, groups, titleOf }: { papers: Paper[]; groups: QualificationGroup[]; titleOf: TitleOf }) {
  const { recent, pinned: pinnedCodes } = useRecentPapers(papers);
  const earlier = recent.slice(1);
  const pinned = pinnedCodes.filter((code) => papers.some((p) => p.subjectCode === code));

  return (
    // minmax(0,1fr): a grid column otherwise grows to its longest line, and the
    // Continue card's title would push the page wider than a phone.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
      <ContinueCard papers={papers} titleOf={titleOf} />

      {pinned.length > 0 && (
        <section aria-labelledby="pinned-h">
          <h2 id="pinned-h" className="text-lg font-semibold text-ink">
            Your subjects
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pinned.map((code) => (
              <li key={code}>
                <Link
                  href={subjectHref(code)}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-chip px-5 text-[15px] font-semibold text-brand hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {titleOf(code)} <Code>{code}</Code>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="lg:hidden">
        <SubjectPicker groups={groups} />
      </div>

      {!recent.length && !pinned.length && (
        <p className="hidden rounded-[16px] bg-brand-tint p-6 text-[17px] text-ink lg:block">
          Choose a subject on the left to see its papers. The papers you open and the subjects you pin show up here.
        </p>
      )}

      {earlier.length > 0 && (
        <section aria-labelledby="recent-h">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-h" className="text-lg font-semibold text-ink">
              Recent
            </h2>
            <button
              type="button"
              onClick={forgetRecent}
              className="h-12 rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint"
            >
              Clear
            </button>
          </div>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {earlier.map((r) => (
              <li key={r.paperKey}>
                <NextLink
                  href={paperHref(r.paperKey, r.question)}
                  className="flex min-h-16 items-center gap-4 px-4 py-3 hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold text-ink">
                      {titleOf(r.paper.subjectCode)} {r.paper.subjectCode} · {sessionLabel(r.paper)}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {paperName(r.paper)} · Question {r.question}
                    </span>
                  </span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="shrink-0 text-brand" aria-hidden="true">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </NextLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
