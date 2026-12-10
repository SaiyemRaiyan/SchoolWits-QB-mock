"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";

import { AccountMenu } from "@/components/ds/account-menu";
import { BottomSheet } from "@/components/ds/bottom-sheet";
import { Code } from "@/components/ds/chip";
import { PressButton, PressLink } from "@/components/ds/press-button";
import { EditQuestionDialog } from "@/components/edit/edit-question-dialog";
import { DocTabs } from "@/components/viewer/doc-tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MarksPill } from "@/components/viewer/marks-pill";
import { PaperSwitcherBody } from "@/components/viewer/paper-switcher";
import { docsFor, hasSolution, QuestionDocument, type Doc } from "@/components/viewer/question-document";
import { useAuth } from "@/hooks/use-auth";
import { useCatalogue } from "@/hooks/use-catalogue";
import { useFullPaper } from "@/hooks/use-full-paper";
import { pushQuery, useUrlState } from "@/hooks/use-url-state";
import type { Question } from "@/lib/api";
import { byNewest, paperHref, paperName, printedCode, sessionLabel, subjectHref } from "@/lib/paper-format";
import { rememberPaper } from "@/lib/reading-history";
import { cn } from "@/lib/utils";

/**
 * One paper, question by question (or whole, with view=all).
 *
 *   ?key=4037/12/M/J/16   the paper
 *   &n=3                  the question on screen
 *   &doc=markscheme       the tab (resets to Question on moving on)
 *   &split=1&pane=solution  desktop Split view: the question beside another document
 *   &view=all             every question in one scroll
 */
export function PaperClient() {
  const [params, setParams] = useUrlState();
  const key = params.get("key") ?? "";
  const { papers, groups } = useCatalogue();
  const { user, admin } = useAuth();
  const full = useFullPaper(key || null);

  const [edited, setEdited] = useState<Record<string, Question>>({});
  const [editing, setEditing] = useState<Question | null>(null);
  const [gridOpen, setGridOpen] = useState(false);
  // One open flag; which surface shows it depends on the trigger used.
  const [switchOpen, setSwitchOpen] = useState(false);
  const [desktopSwitch, setDesktopSwitch] = useState(false);
  const panelId = useId();

  const questions = useMemo(() => full.questions.map((q) => edited[q.uid] ?? q), [full.questions, edited]);
  const n = Number(params.get("n"));
  const index = Math.max(questions.findIndex((q) => q.id === n), 0);
  const question = questions[index];

  const whole = params.get("view") === "all";
  const docs = docsFor(question);
  // Whole paper: the Solution tab when at least one question has one.
  const wholeDocs: Doc[] = questions.some(hasSolution) ? ["question", "markscheme", "solution"] : ["question", "markscheme"];
  const docParam = params.get("doc") as Doc | null;
  const doc: Doc = docParam && (whole ? wholeDocs : docs).includes(docParam) ? docParam : "question";
  const paneDocs: Doc[] = docs.filter((d) => d !== "question");
  const paneParam = params.get("pane") as Doc | null;
  const pane: Doc = paneParam && paneDocs.includes(paneParam) ? paneParam : "markscheme";
  const split = params.get("split") === "1";

  const meta = papers?.find((p) => p.paperKey === key) ?? question;
  const subjectTitle =
    groups?.flatMap((g) => g.subjects).find((s) => s.code === meta?.subjectCode)?.title ?? meta?.subject ?? "";
  const siblings = useMemo(
    () => (papers ?? []).filter((p) => p.subjectCode === meta?.subjectCode).sort(byNewest),
    [papers, meta?.subjectCode],
  );

  // The tab and bookmark name: one static page serves every paper.
  const pageTitle = meta && "label" in meta && subjectTitle
    ? `${subjectTitle} ${meta.subjectCode} ${sessionLabel(meta)} ${paperName(meta)}`
    : "";
  useEffect(() => {
    if (pageTitle) document.title = `${pageTitle} · School Wits`;
  }, [pageTitle]);

  // Where you were, for the Continue card and Recent on Browse.
  const shownId = question?.id;
  useEffect(() => {
    if (key && shownId && !whole) rememberPaper(key, shownId);
  }, [key, shownId, whole]);

  const go = (i: number) => {
    const target = questions[Math.min(Math.max(i, 0), questions.length - 1)];
    if (!target) return;
    if (whole) {
      document.getElementById(`q-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setParams({ n: String(target.id), doc: null });
    window.scrollTo(0, 0);
  };

  // Left and right arrows step through the questions, unless a field, a tab
  // list or a dialog has the keyboard.
  useEffect(() => {
    if (whole || editing || gridOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable], [role=tablist], [role=radiogroup], [role=dialog]")) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!key) {
    return (
      <Message title="No paper chosen">
        <PressLink href="/browse">Browse papers</PressLink>
      </Message>
    );
  }

  const backHref = meta ? subjectHref(meta.subjectCode) : "/browse";
  const title = `${subjectTitle}${meta ? ` · ${sessionLabel(meta)}` : ""}`;
  const sub = meta ? paperName(meta) : "";
  const current = siblings.find((p) => p.paperKey === key);
  const canSwitch = Boolean(current) && siblings.length > 1;
  const qualification = groups?.find((g) => g.subjects.some((s) => s.code === meta?.subjectCode))?.qualification;
  const switcher = current && (
    <PaperSwitcherBody
      key={key}
      current={current}
      siblings={siblings}
      subjectTitle={subjectTitle}
      qualification={qualification}
      onOpen={(paperKey) => {
        setSwitchOpen(false);
        pushQuery(paperHref(paperKey));
        window.scrollTo(0, 0);
      }}
    />
  );
  const counter = question ? `Question ${index + 1} of ${questions.length}` : "";
  const editButton = (q: Question) =>
    admin && (
      <button
        type="button"
        onClick={() => setEditing(q)}
        className="ml-auto flex h-12 items-center rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-brand-tint"
      >
        Edit
      </button>
    );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-page">
        <div className="flex h-16 items-center gap-2 px-2 md:gap-3 md:px-4">
          <Link href="/" className="hidden shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-brand md:block" aria-label="School Wits home">
            <Image src="/img/logo.jpg" alt="" width={32} height={32} className="size-8 rounded-lg object-cover" />
          </Link>
          <Link
            href={backHref}
            aria-label={`Back to ${subjectTitle || "Browse"}`}
            className="flex size-12 shrink-0 items-center justify-center rounded-lg text-brand hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="sr-only">{`${title} ${sub}`}</h1>
            {canSwitch ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDesktopSwitch(false);
                    setSwitchOpen(true);
                  }}
                  aria-haspopup="dialog"
                  aria-label={`${title}. Switch paper`}
                  className="-mx-2 flex max-w-full items-center gap-1 rounded-lg px-2 py-1 text-left hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand md:hidden"
                >
                  {/* A phone has room for the subject on line one, so the session moves down. */}
                  <TitleLines title={subjectTitle} sub={meta ? `${sessionLabel(meta)} · ${sub}` : sub} chevron />
                </button>
                <Popover open={switchOpen && desktopSwitch} onOpenChange={(o) => { setDesktopSwitch(true); setSwitchOpen(o); }}>
                  <PopoverTrigger
                    render={
                      <button
                        type="button"
                        aria-label={`${title}. Switch paper`}
                        className="-mx-2 hidden max-w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand md:flex"
                      />
                    }
                  >
                    <TitleLines title={title} sub={sub} code={meta ? printedCode(meta) : undefined} chevron />
                  </PopoverTrigger>
                  <PopoverContent align="start" sideOffset={8} className="w-[420px] gap-0 rounded-[16px] bg-page p-5 text-ink shadow-lg ring-line">
                    <p className="mb-4 text-lg font-semibold">Switch paper</p>
                    {switcher}
                  </PopoverContent>
                </Popover>
              </>
            ) : (
              <div aria-hidden="true">
                <TitleLines title={title} sub={sub} code={meta ? printedCode(meta) : undefined} />
              </div>
            )}
          </div>

          <ToggleButton on={whole} onClick={() => setParams({ view: whole ? null : "all" })} className="hidden md:flex">
            Whole paper
          </ToggleButton>
          {!whole && (
            <ToggleButton on={split} onClick={() => setParams({ split: split ? null : "1" })} className="hidden lg:flex">
              Split view
            </ToggleButton>
          )}
          <AccountMenu user={user} admin={admin} />
        </div>

        {whole && questions.length > 0 && (
          // Whole paper on a phone: jump to a question, or go back to one at a time.
          <div className="flex h-14 items-center gap-2 bg-brand-tint px-2 md:hidden">
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg text-[16px] font-semibold text-ink hover:bg-chip"
              aria-haspopup="dialog"
            >
              All {questions.length} questions
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                setParams({ view: null, doc: null });
                window.scrollTo(0, 0);
              }}
              className="flex h-12 shrink-0 items-center rounded-lg px-3 text-[15px] font-semibold text-brand hover:bg-chip"
            >
              One at a time
            </button>
          </div>
        )}
        {!whole && questions.length > 0 && (
          <div className="flex h-14 items-center gap-2 bg-brand-tint px-2 lg:hidden">
            <StepButton dir="prev" disabled={index === 0} onClick={() => go(index - 1)} />
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg text-[16px] font-semibold text-ink hover:bg-chip"
              aria-haspopup="dialog"
            >
              {counter}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <StepButton dir="next" disabled={index >= questions.length - 1} onClick={() => go(index + 1)} />
          </div>
        )}
      </header>

      {full.loading ? (
        <div className="mx-auto grid w-full max-w-[720px] gap-4 px-4 py-8" aria-busy="true">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-chip" />
          <div className="h-72 animate-pulse rounded-[16px] bg-chip" />
          <span className="sr-only">Loading the paper.</span>
        </div>
      ) : !questions.length ? (
        <Message title="This paper could not be found">
          <PressLink href="/browse">Browse papers</PressLink>
        </Message>
      ) : (
        <div className="flex flex-1">
          <QuestionRail
            questions={questions}
            current={whole ? null : index}
            onPick={go}
          />

          <main className="min-w-0 flex-1 px-4 pt-6 pb-28 md:px-8 lg:pb-16">
            {whole ? (
              <div className="mx-auto max-w-[720px]">
                <div className="sticky top-30 z-30 -mx-4 bg-page px-4 md:top-16 md:-mx-8 md:px-8">
                  <DocTabs docs={wholeDocs} value={doc === "video" ? "question" : doc} onChange={(d) => setParams({ doc: d === "question" ? null : d })} label="Document" panelId={panelId} />
                </div>
                <div id={panelId} role="tabpanel" className="grid gap-12 pt-6">
                  {questions.map((q) => (
                    <article key={q.uid} id={`q-${q.id}`} className="scroll-mt-48 md:scroll-mt-32">
                      <QuestionHeading question={q} action={editButton(q)} />
                      <div className="mt-4">
                        <QuestionDocument question={q} doc={doc === "video" ? "question" : doc} />
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ) : (
              question && (
                <>
                  {split && (
                    <div className="mx-auto hidden max-w-[1480px] grid-cols-2 items-start gap-8 lg:grid">
                      <section aria-label="Question" className="min-w-0">
                        <QuestionHeading question={question} action={editButton(question)} />
                        <div className="mt-4">
                          <QuestionDocument question={question} doc="question" />
                        </div>
                      </section>
                      <section className="sticky top-24 max-h-[calc(100vh-7rem)] min-w-0 overflow-y-auto rounded-[16px] bg-brand-tint px-6 pb-6">
                        <div className="sticky top-0 z-10 -mx-6 bg-brand-tint px-6 pt-2">
                          <DocTabs docs={paneDocs} value={pane} onChange={(d) => setParams({ pane: d })} label="Beside the question" panelId={`${panelId}-pane`} />
                        </div>
                        <div id={`${panelId}-pane`} role="tabpanel" className="pt-5">
                          <QuestionDocument question={question} doc={pane} />
                        </div>
                      </section>
                    </div>
                  )}

                  <div className={cn("mx-auto max-w-[720px]", split && "lg:hidden")}>
                    <div className="hidden lg:block">
                      <DocTabs docs={docs} value={doc} onChange={(d) => setParams({ doc: d === "question" ? null : d })} label="Document" panelId={panelId} />
                    </div>
                    <div className="pt-0 lg:pt-6">
                      <QuestionHeading question={question} action={editButton(question)} />
                    </div>
                    <div id={panelId} role="tabpanel" className="mt-4">
                      <QuestionDocument question={question} doc={doc} />
                    </div>
                  </div>

                  <div className="mx-auto mt-12 flex max-w-[720px] items-center justify-between gap-3">
                    <PressButton variant="secondary" disabled={index === 0} onClick={() => go(index - 1)}>
                      <Chevron dir="prev" />
                      Previous
                    </PressButton>
                    <span className="hidden text-[15px] text-ink-muted sm:block">{counter}</span>
                    <PressButton disabled={index >= questions.length - 1} onClick={() => go(index + 1)}>
                      Next
                      <Chevron dir="next" />
                    </PressButton>
                  </div>
                </>
              )
            )}
          </main>
        </div>
      )}

      {!whole && question && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-page px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] lg:hidden">
          <DocTabs docs={docs} value={doc} onChange={(d) => setParams({ doc: d === "question" ? null : d })} label="Document" panelId={panelId} variant="bar" />
        </div>
      )}

      <BottomSheet open={switchOpen && !desktopSwitch} onOpenChange={setSwitchOpen} title="Switch paper">
        {switcher}
      </BottomSheet>

      <BottomSheet open={gridOpen} onOpenChange={setGridOpen} title="Questions">
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {questions.map((q, i) => (
            <button
              key={q.uid}
              type="button"
              aria-current={i === index ? "true" : undefined}
              onClick={() => {
                setGridOpen(false);
                go(i);
              }}
              className={cn(
                "flex h-12 items-center justify-center rounded-[10px] text-[16px] font-semibold",
                i === index ? "bg-brand text-page" : "bg-chip text-ink hover:bg-brand-tint",
              )}
            >
              {q.id}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setGridOpen(false);
            setParams({ view: whole ? null : "all" });
            window.scrollTo(0, 0);
          }}
          className="mt-4 h-12 w-full rounded-[12px] border border-edge text-[15px] font-semibold text-brand hover:bg-brand-tint"
        >
          {whole ? "One question at a time" : "Whole paper"}
        </button>
      </BottomSheet>

      <EditQuestionDialog
        question={editing}
        onClose={() => setEditing(null)}
        onSaved={(content) => editing && setEdited((prev) => ({ ...prev, [editing.uid]: { ...editing, content } }))}
        onVideoSaved={(updated) => setEdited((prev) => ({ ...prev, [updated.uid]: updated }))}
      />
    </>
  );
}

/** The title, with the switch chevron right after it on the first line. */
function TitleLines({ title, sub, code, chevron }: { title: string; sub: string; code?: string; chevron?: boolean }) {
  return (
    <span className="block min-w-0">
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate text-[16px] leading-tight font-semibold text-ink md:text-[17px]">{title}</span>
        {chevron && <SwitchChevron />}
      </span>
      <span className="block truncate text-sm text-ink-muted">
        {sub}
        {code && <Code className="ml-2 hidden md:inline">{code}</Code>}
      </span>
    </span>
  );
}

function SwitchChevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="shrink-0 text-brand" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function QuestionHeading({ question, action }: { question: Question; action?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <h2 className="text-[26px] leading-tight font-semibold text-ink">Question {question.id}</h2>
        <MarksPill marks={question.marks} />
        {action}
      </div>
      {question.topic && <p className="mt-1 text-[15px] text-ink-muted">{question.topic}</p>}
    </div>
  );
}

/** The desktop rail: every question, its marks and topic, the current one marked. */
function QuestionRail({
  questions,
  current,
  onPick,
}: {
  questions: Question[];
  current: number | null;
  onPick: (index: number) => void;
}) {
  return (
    <nav aria-label="Questions" className="hidden w-60 shrink-0 border-r border-line lg:block">
      <p className="px-5 pt-4 pb-1 text-sm font-semibold text-ink-muted">{questions.length} questions</p>
      <ol className="sticky top-16 grid max-h-[calc(100vh-4rem)] grid-cols-[minmax(0,1fr)] gap-1 overflow-x-hidden overflow-y-auto px-2 pb-4 [scrollbar-color:var(--edge)_transparent] [scrollbar-width:thin]">
        {questions.map((q, i) => {
          const on = i === current;
          return (
            <li key={q.uid}>
              <button
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => onPick(i)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  on ? "bg-brand text-page" : "text-ink hover:bg-chip",
                )}
              >
                <span className="w-7 text-[17px] font-semibold">{q.id}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm", on ? "text-page" : "text-ink-muted")}>{q.topic || (q.kind === "mcq" ? "Multiple choice" : "Structured")}</span>
                </span>
                {q.marks != null && <Code className={on ? "text-page" : "text-ink-muted"}>[{q.marks}]</Code>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function ToggleButton({ on, className, ...rest }: { on: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        "h-12 shrink-0 items-center rounded-[12px] border px-4 text-[15px] font-semibold",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        on ? "border-transparent bg-marker text-ink" : "border-edge text-ink hover:bg-chip",
        className,
      )}
      {...rest}
    />
  );
}

function Chevron({ dir }: { dir: "prev" | "next" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
    </svg>
  );
}

function StepButton({ dir, ...rest }: { dir: "prev" | "next" } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={dir === "prev" ? "Previous question" : "Next question"}
      className="flex size-12 items-center justify-center rounded-lg text-brand hover:bg-chip disabled:opacity-40"
      {...rest}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={dir === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
      </svg>
    </button>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      {children}
    </div>
  );
}
