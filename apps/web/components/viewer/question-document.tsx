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
  const checkable = Boolean(correct) && items.some((i) => i.label.toUpperCase() === correct);

  // Stem and parts; listed options are drawn below in the board's layout,
  // answerable when the correct letter is known.
  const html = useMemo(
    () => renderQuestionHtml(items.length && content ? { ...content, options: null } : content),
    [content, items.length],
  );

  return (
    <>
      <QuestionHtml html={html} className="question-body" />
      {items.length > 0 && <McqOptions key={question.uid} items={items} correct={checkable ? correct : null} />}
    </>
  );
}

const OPTION_ROW =
  "flex min-h-14 w-full items-center gap-3 rounded-[12px] border-2 px-3 py-2 text-left text-[17px] text-ink";
const OPTION_KEY = "flex size-8 shrink-0 items-center justify-center rounded-full text-[15px] font-bold";

/**
 * Multiple choice as the boards draw it: one full-width row per option,
 * the letter in a round badge. Always clickable: with a stored answer it
 * says right or wrong, without one it points to the mark scheme. Nothing is saved;
 * self-marking with a score comes later.
 */
function McqOptions({ items, correct }: { items: { label: string; content: string }[]; correct: string | null }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const ref = useRenderedMath([items]);
  const right = correct !== null && chosen === correct;

  return (
    <div ref={ref} className="mt-4">
      <div role="radiogroup" aria-label="Answer options" className="grid gap-3">
        {items.map((item) => {
          const label = item.label.toUpperCase();
          const picked = chosen === label;
          // Without a stored answer there is nothing to mark: the pick is just shown.
          const showRight = correct !== null && chosen !== null && label === correct;
          const showWrong = correct !== null && picked && !right;
          return (
            <button
              key={item.label}
              type="button"
              role="radio"
              aria-checked={picked}
              onClick={() => setChosen(label)}
              className={cn(
                OPTION_ROW,
                "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                showRight ? "border-ok" : showWrong ? "border-bad" : picked ? "border-brand" : "border-edge hover:bg-chip",
              )}
            >
              <span
                className={cn(
                  OPTION_KEY,
                  showRight ? "bg-ok text-page" : showWrong ? "bg-bad text-page" : picked ? "bg-brand text-page" : "bg-chip text-brand",
                )}
              >
                {item.label}
              </span>
              <span className="min-w-0 [&_p]:m-0" dangerouslySetInnerHTML={{ __html: item.content || "" }} />
            </button>
          );
        })}
      </div>
      <p
        className={cn("mt-3 text-[15px]", chosen === null || correct === null ? "text-ink-muted" : right ? "text-ok" : "text-bad")}
        aria-live="polite"
      >
        {chosen === null
          ? correct === null
            ? "Choose an answer, then open Mark scheme to compare."
            : "Choose an answer to check it."
          : correct === null
            ? `You chose ${chosen}. Open Mark scheme to see the answer.`
          : right
            ? "Correct. Open Mark scheme or Solution to see why."
            : `Not quite. The correct answer is ${correct}.`}
      </p>
    </div>
  );
}
