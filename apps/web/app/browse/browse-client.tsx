"use client";

import { useCallback, useEffect, useMemo } from "react";

import { BrowseHome, ContinueCard } from "@/components/browse/browse-home";
import { BrowseSearch } from "@/components/browse/browse-search";
import { QueryLink } from "@/components/browse/query-link";
import { QuestionResults } from "@/components/browse/question-results";
import { PinIcon, QualificationSwitch, SubjectList } from "@/components/browse/subject-nav";
import {
  facetOptions,
  FacetFilters,
  FACETS,
  matchesSelection,
  PaperGroups,
  type Facet,
  type Selection,
} from "@/components/browse/subject-papers";
import { Chip, Code } from "@/components/ds/chip";
import { SiteFooter } from "@/components/ds/site-footer";
import { AppBar } from "@/components/ds/app-bar";
import { useCatalogue } from "@/hooks/use-catalogue";
import { useReadingHistory } from "@/hooks/use-reading-history";
import { useTopicsForSubject } from "@/hooks/use-topics-for-subject";
import { useUrlState } from "@/hooks/use-url-state";
import { togglePinned } from "@/lib/reading-history";
import { cn } from "@/lib/utils";

/**
 * Browse, in three states, all in the query string so each is a link:
 *   /browse                 home: Continue, your subjects, every subject, Recent
 *   /browse?code=4037       one subject's papers, filtered by year / session / paper
 *                           (&topic= lists that subject's questions on one topic)
 *   /browse?q=words         questions whose text matches (&code= keeps it to a subject)
 * Opening a paper goes to /browse/paper.
 */
export function BrowseClient() {
  const [params, setParams] = useUrlState();
  const { papers, groups, subjectNameByCode, failed } = useCatalogue();
  const history = useReadingHistory();

  const code = params.get("code") ?? "";
  const text = (params.get("q") ?? "").trim();
  const yearParam = params.get("year") ?? "";
  const sessionParam = params.get("session") ?? "";
  const paperParam = params.get("paper") ?? "";
  const selection: Selection = useMemo(
    () => ({ year: split(yearParam), session: split(sessionParam), paper: split(paperParam) }),
    [yearParam, sessionParam, paperParam],
  );

  const subjects = useMemo(() => groups?.flatMap((g) => g.subjects) ?? [], [groups]);
  const subject = subjects.find((s) => s.code === code);
  const subjectName = code ? (subjectNameByCode?.get(code) ?? "") : "";
  // The tab and bookmark name for a subject page (/browse?code=5054).
  const subjectTitle = subject ? `${subject.title} ${subject.code} past papers` : "";
  useEffect(() => {
    if (subjectTitle) document.title = `${subjectTitle} · School Wits`;
  }, [subjectTitle]);
  const titleOf = useCallback((c: string) => subjects.find((s) => s.code === c)?.title ?? c, [subjects]);

  const subjectPapers = useMemo(() => (papers ?? []).filter((p) => p.subjectCode === code), [papers, code]);
  const options = useMemo(() => facetOptions(subjectPapers, selection), [subjectPapers, selection]);
  const visible = useMemo(() => subjectPapers.filter((p) => matchesSelection(p, selection)), [subjectPapers, selection]);

  const topics = useTopicsForSubject(subjectName || null);
  const topicParam = params.get("topic") ?? "";
  // A topic this subject does not have is ignored rather than emptying the page.
  const topic = topics.topics.find((t) => t.toLowerCase() === topicParam.toLowerCase()) ?? "";

  const toggle = (facet: Facet, value: string) => {
    const now = selection[facet];
    const next = now.includes(value) ? now.filter((v) => v !== value) : [...now, value];
    setParams({ [facet]: next.join(",") });
  };
  const clearFilters = () => setParams({ year: null, session: null, paper: null, topic: null });
  const filtered = FACETS.some((f) => selection[f].length) || Boolean(topic);

  const onSearchText = useCallback(
    (term: string, withinSubject: boolean) =>
      setParams(
        withinSubject
          ? { q: term }
          : { q: term, code: null, year: null, session: null, paper: null, topic: null },
      ),
    [setParams],
  );

  const loading = !papers || !groups;
  const pinned = history.pinned.includes(code);

  const qualification =
    params.get("qual") ?? subject?.qualification ?? groups?.find((g) => g.paperCount > 0)?.qualification ?? "";
  const qualGroup = groups?.find((g) => g.qualification === qualification);

  // DesktopBrowse board: qualification, subjects, then the filters, always on the left.
  const sideColumn = groups && (
    <aside className="hidden w-[280px] shrink-0 border-r border-line lg:block">
      <div className="sticky top-[72px] grid max-h-[calc(100vh-72px)] grid-cols-[minmax(0,1fr)] gap-6 overflow-x-hidden overflow-y-auto px-5 py-6 [scrollbar-color:var(--edge)_transparent] [scrollbar-width:thin]">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Qualification</p>
          <QualificationSwitch groups={groups} value={qualification} onChange={(q) => setParams({ qual: q })} />
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Subject</p>
          <SubjectList group={qualGroup} current={code} pinned={history.pinned} />
        </div>
        {code && subject && !text && (
          <FacetFilters options={options} selection={selection} onToggle={toggle} layout="column" />
        )}
      </div>
    </aside>
  );

  const search = papers && groups && (
    <BrowseSearch
      papers={papers}
      subjects={subjects}
      scopeCode={subject?.code}
      scopeTitle={subject?.title}
      onSearchText={onSearchText}
      size="bar"
    />
  );

  return (
    <>
      <AppBar search={search} />
      <div className="flex min-h-[calc(100svh-4rem)] w-full flex-1">
        {sideColumn}

        <main className="w-full min-w-0 flex-1 px-4 pt-6 pb-16 md:px-8 md:pt-8">
          {failed ? (
            <p className="py-16 text-center text-[17px] text-ink-muted">
              Could not load the question bank. Please refresh the page.
            </p>
          ) : loading ? (
            <div className="grid gap-4" aria-busy="true">
              <div className="h-14 animate-pulse rounded-[12px] bg-chip" />
              <div className="h-40 animate-pulse rounded-[16px] bg-chip" />
              <span className="sr-only">Loading the papers.</span>
            </div>
          ) : (
            <>
              <h1 className="sr-only">Browse papers</h1>
              <BrowseSearch
                papers={papers}
                subjects={subjects}
                scopeCode={subject?.code}
                scopeTitle={subject?.title}
                onSearchText={onSearchText}
                className="mb-8 md:hidden"
              />

              <div>
                {text ? (
                  <section aria-labelledby="results-h">
                    <h2 id="results-h" className="text-2xl font-semibold text-ink">
                      “{text}”
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {subject && (
                        <Chip selected onClick={() => setParams({ code: null })} aria-label={`Remove ${subject.title}`}>
                          {subject.title} <span aria-hidden>×</span>
                        </Chip>
                      )}
                      <button
                        type="button"
                        onClick={() => setParams({ q: null })}
                        className="h-12 rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint"
                      >
                        Clear search
                      </button>
                    </div>
                    <div className="mt-4">
                      <QuestionResults filters={{ text, subject: subjectName || undefined }} titleOf={titleOf} />
                    </div>
                  </section>
                ) : code && subject ? (
                  <section aria-labelledby="subject-h">
                    <QueryLink href="/browse" className="flex h-12 items-center text-[15px] font-semibold text-brand lg:hidden">
                      ← All subjects
                    </QueryLink>
                    <div className="mb-8 hidden lg:block">
                      <ContinueCard papers={papers} titleOf={titleOf} />
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <h2 id="subject-h" className="text-[28px] leading-tight font-semibold text-ink md:text-[32px]">
                          {subject.title} {subject.code}
                        </h2>
                        <p className="mt-1 text-[15px] text-ink-muted">
                          {subject.qualification} ·{" "}
                          {visible.length === subjectPapers.length
                            ? `${subjectPapers.length} paper${subjectPapers.length === 1 ? "" : "s"}`
                            : `${visible.length} of ${subjectPapers.length} papers`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePinned(subject.code)}
                        aria-pressed={pinned}
                        className={cn(
                          "flex h-12 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-semibold",
                          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                          pinned ? "bg-brand text-page" : "bg-chip text-brand hover:bg-brand-tint",
                        )}
                      >
                        <PinIcon filled={pinned} />
                        {pinned ? "Pinned" : "Pin"}
                      </button>
                    </div>

                    <div className="mt-5 lg:hidden">
                      <FacetFilters options={options} selection={selection} onToggle={toggle} layout="rows" />
                    </div>

                    {topics.topics.length > 0 && (
                      <label className="mt-5 flex flex-wrap items-center gap-3">
                        <span className="text-[15px] font-semibold text-ink">Topic</span>
                        <select
                          value={topic}
                          onChange={(e) => setParams({ topic: e.target.value })}
                          className={cn(
                            "h-12 max-w-full min-w-0 flex-1 rounded-[12px] border-2 px-3 text-[16px] text-ink outline-none focus:border-brand sm:max-w-sm",
                            topic ? "border-marker bg-marker/20" : "border-edge bg-page",
                          )}
                        >
                          <option value="">Whole papers</option>
                          {topics.topics.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {filtered && (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {FACETS.flatMap((f) =>
                          selection[f].map((v) => (
                            <Chip key={`${f}-${v}`} selected onClick={() => toggle(f, v)} aria-label={`Remove ${v}`}>
                              {f === "paper" ? `Paper ${v}` : v} <span aria-hidden>×</span>
                            </Chip>
                          )),
                        )}
                        {topic && (
                          <Chip selected onClick={() => setParams({ topic: null })} aria-label={`Remove ${topic}`}>
                            {topic} <span aria-hidden>×</span>
                          </Chip>
                        )}
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="h-12 rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint"
                        >
                          Clear filters
                        </button>
                      </div>
                    )}

                    <div className="mt-8">
                      {topic ? (
                        <QuestionResults
                          filters={{ subject: subjectName, topic }}
                          keep={(q) => matchesSelection(q, selection)}
                          titleOf={titleOf}
                        />
                      ) : visible.length ? (
                        <PaperGroups papers={visible} />
                      ) : (
                        <p className="py-10 text-center text-[15px] text-ink-muted">
                          No paper fits all of those. Remove a filter to see more.
                        </p>
                      )}
                    </div>
                  </section>
                ) : (
                  <>
                    {code && (
                      <p className="mb-8 rounded-[12px] bg-brand-tint p-4 text-[15px] text-ink">
                        There are no papers for <Code>{code}</Code> yet. Pick another subject.
                      </p>
                    )}
                    <BrowseHome papers={papers} groups={groups} titleOf={titleOf} />
                  </>
                )}
              </div>
            </>
          )}
        </main>
      </div>
      <SiteFooter />
    </>
  );
}

function split(value: string): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}
