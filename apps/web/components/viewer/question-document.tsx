"use client";

import { useMemo, useState } from "react";

import { MarkSchemeTable } from "@/components/browse/mark-scheme-table";
import { QuestionHtml } from "@/components/browse/question-html";
import { VideoPanel } from "@/components/browse/video-panel";
import { useRenderedMath } from "@/hooks/use-rendered-math";
import type { Question } from "@/lib/api";
import { cn } from "@/lib/utils";
import { renderQuestionHtml, renderWorkedSolution, toMarkSchemeRows } from "@schoolwits/render";

export type Doc = "question" | "markscheme" | "solution" | "video";

export const DOC_LABEL: Record<Doc, string> = {
  question: "Question",
  markscheme: "Mark scheme",
  solution: "Solution",
  video: "Video",
};

export function docsFor(q: Question | undefined): Doc[] {
  const docs: Doc[] = ["question", "markscheme", "solution"];
  if (q && (q.videoUrl || q.videoId)) docs.push("video");
  return docs;
}

/** One of a question's documents, in the reading styles (.ds-reading). */
export function QuestionDocument({ question, doc }: { question: Question; doc: Doc }) {
  return (
    <div className="ds-reading">
      {doc === "question" && <QuestionText question={question} />}
      {doc === "markscheme" && <MarkScheme question={question} />}
      {doc === "solution" && <Solution question={question} />}
      {doc === "video" && <VideoPanel question={question} />}
    </div>
  );
}

function MarkScheme({ question }: { question: Question }) {
  const rows = useMemo(() => toMarkSchemeRows(question.content, { showGuidance: true }), [question.content]);
  return <MarkSchemeTable rows={rows} />;
}

function Solution({ question }: { question: Question }) {
  const html = useMemo(() => renderWorkedSolution(question.content), [question.content]);
  return <QuestionHtml html={html} className="worked-solution" />;
}

function QuestionText({ question }: { question: Question }) {
  const content = question.content;
  const items = content?.options?.items ?? [];
  const correct = content?.answer?.correct?.trim().toUpperCase() || null;
  const checkable = items.length > 0 && Boolean(correct) && items.some((i) => i.label.toUpperCase() === correct);

  // Stem and parts; the options are drawn below as buttons when they can be checked.
  const html = useMemo(
    () => renderQuestionHtml(checkable && content ? { ...content, options: null } : content),
    [content, checkable],
  );

  return (
    <>
      <QuestionHtml html={html} className="question-body" />
      {checkable && <McqOptions key={question.uid} items={items} correct={correct!} />}
    </>
  );
}

/**
 * Multiple choice you can answer: pick one, it says right or wrong and
 * which is correct. Nothing is saved; self-marking with a score comes later.
 */
function McqOptions({ items, correct }: { items: { label: string; content: string }[]; correct: string }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const ref = useRenderedMath([items]);
  const right = chosen === correct;

  return (
    <div ref={ref} className="mt-4">
      <div role="radiogroup" aria-label="Answer options" className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => {
          const label = item.label.toUpperCase();
          const picked = chosen === label;
          const showRight = chosen !== null && label === correct;
          const showWrong = picked && !right;
          return (
            <button
              key={item.label}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setChosen(label)}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-[12px] border-2 px-3 py-2 text-left text-[17px] text-ink transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                showRight ? "border-ok" : showWrong ? "border-bad" : picked ? "border-brand" : "border-edge hover:bg-chip",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-[15px] font-bold",
                  showRight ? "bg-ok text-page" : showWrong ? "bg-bad text-page" : "bg-chip text-ink",
                )}
              >
                {item.label}
              </span>
              <span className="min-w-0 [&_p]:m-0" dangerouslySetInnerHTML={{ __html: item.content || "" }} />
            </button>
          );
        })}
      </div>
      <p className={cn("mt-3 text-[15px]", chosen === null ? "text-ink-muted" : right ? "text-ok" : "text-bad")} aria-live="polite">
        {chosen === null
          ? "Choose an answer to check it."
          : right
            ? "Correct. Open Mark scheme or Solution to see why."
            : `Not quite. The correct answer is ${correct}.`}
      </p>
    </div>
  );
}
