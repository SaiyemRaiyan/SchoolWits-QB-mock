"use client";

import NextLink from "next/link";
import { useMemo, useState } from "react";

import { Chip, Code } from "@/components/ds/chip";
import { PressLink } from "@/components/ds/press-button";
import { useReadingHistory } from "@/hooks/use-reading-history";
import type { Paper, QualificationGroup } from "@/lib/api";
import { paperHref, paperName, sessionLabel, subjectHref } from "@/lib/paper-format";
import { forgetRecent } from "@/lib/reading-history";

import { QueryLink as Link } from "./query-link";

/** Home state of Browse: Continue, your subjects, every subject, Recent. */
export function BrowseHome({ papers, groups }: { papers: Paper[]; groups: QualificationGroup[] }) {
  const history = useReadingHistory();
  const byKey = useMemo(() => new Map(papers.map((p) => [p.paperKey, p])), [papers]);
  const titleOf = useMemo(() => {
    const m = new Map(groups.flatMap((g) => g.subjects).map((s) => [s.code, s.title]));
    return (code: string) => m.get(code) ?? code;
  }, [groups]);

  // A paper deleted since it was opened just drops out.
  const recent = history.recent
    .map((r) => ({ ...r, paper: byKey.get(r.paperKey) }))
    .filter((r): r is typeof r & { paper: Paper } => Boolean(r.paper));
  const [last, ...earlier] = recent;
  const pinned = history.pinned.filter((code) => papers.some((p) => p.subjectCode === code));

  return (
    <div className="grid gap-10">
      {last && (
        <section aria-labelledby="continue-h" className="rounded-[16px] bg-brand-tint p-5 md:p-6">
          <h2 id="continue-h" className="text-sm font-semibold text-ink-muted">
            Continue
          </h2>
          <p className="mt-1 text-xl font-bold text-ink">
            {titleOf(last.paper.subjectCode)} <Code className="text-ink-muted">{last.paper.subjectCode}</Code>
          </p>
          <p className="mt-0.5 text-[15px] text-ink-muted">
            {paperName(last.paper)} · {sessionLabel(last.paper)} · Question {last.question}
          </p>
          <PressLink href={paperHref(last.paperKey, last.question)} className="mt-4">
            Continue
          </PressLink>
        </section>
      )}

      {pinned.length > 0 && (
        <section aria-labelledby="pinned-h">
          <h2 id="pinned-h" className="text-lg font-bold text-ink">
            Your subjects
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {pinned.map((code) => (
              <li key={code}>
                <Link
                  href={subjectHref(code)}
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-edge px-5 text-[15px] font-semibold text-ink hover:bg-chip focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {titleOf(code)} <Code className="text-ink-muted">{code}</Code>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SubjectPicker groups={groups} />

      {earlier.length > 0 && (
        <section aria-labelledby="recent-h">
          <div className="flex items-center justify-between gap-3">
            <h2 id="recent-h" className="text-lg font-bold text-ink">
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
                      {titleOf(r.paper.subjectCode)} · {paperName(r.paper)}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {sessionLabel(r.paper)} · Question {r.question}
                    </span>
                  </span>
                  <Code className="shrink-0 text-ink-muted">{r.paperKey}</Code>
                </NextLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Qualification, then subject by code (DESIGN.md: "Physics" alone is ambiguous). */
export function SubjectPicker({ groups }: { groups: QualificationGroup[] }) {
  const withPapers = groups.filter((g) => g.paperCount > 0);
  const [picked, setPicked] = useState<string | null>(null);
  const qualification = picked ?? withPapers[0]?.qualification ?? "";
  const group = withPapers.find((g) => g.qualification === qualification);

  return (
    <section aria-labelledby="all-subjects-h">
      <h2 id="all-subjects-h" className="text-lg font-bold text-ink">
        All subjects
      </h2>
      {withPapers.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Qualification">
          {withPapers.map((g) => (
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
              <Link
                href={subjectHref(s.code)}
                className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span className="flex-1 text-[16px] font-semibold text-ink">{s.title}</span>
                <Code className="text-ink-muted">{s.code}</Code>
                <span className="w-20 text-right text-sm text-ink-muted">
                  {s.paperCount} paper{s.paperCount === 1 ? "" : "s"}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}
