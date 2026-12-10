"use client";

import { useId, useState } from "react";

import { MarkSchemeTable } from "@/components/browse/mark-scheme-table";
import { QuestionHtml } from "@/components/browse/question-html";
import { DocTabs } from "@/components/viewer/doc-tabs";
import { MarksPill } from "@/components/viewer/marks-pill";
import type { Doc } from "@/components/viewer/question-document";
import { renderQuestionHtml, renderWorkedSolution, toMarkSchemeRows } from "@schoolwits/render";
import type { ParsedQuestion } from "@/lib/api";

const DOCS: Doc[] = ["question", "markscheme", "solution"];

type PreviewPanelProps = {
  questions: ParsedQuestion[];
  /** The paper id, once the .tex has been read. */
  label?: string | null;
};

/**
 * What the paper will look like. The same renderer and stylesheet the viewer
 * uses, so this is what students will read, not an approximation. Tall and
 * wide, because checking a paper means reading it.
 */
export function PreviewPanel({ questions, label }: PreviewPanelProps) {
  const [doc, setDoc] = useState<Doc>("question");
  const panelId = useId();
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 0), 0);

  return (
    <section aria-label="Preview" className="rounded-[16px] border border-line bg-page text-ink">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-4">
        <h2 className="text-lg font-semibold">Preview</h2>
        {label && <span className="font-code text-sm text-ink-muted">{label}</span>}
        {questions.length > 0 && (
          <span className="ml-auto text-[15px] text-ink-muted">
            {questions.length} questions · {totalMarks} marks
          </span>
        )}
        <div className="w-full">
          <DocTabs docs={DOCS} value={doc} onChange={setDoc} label="Preview a document" panelId={panelId} />
        </div>
      </header>

      {!questions.length ? (
        <p className="flex min-h-[28rem] items-center justify-center p-10 text-center text-[15px] text-ink-muted">
          The paper appears here once the server has read it, exactly as students will read it. Pick Review in the queue to open one.
        </p>
      ) : (
        <div
          id={panelId}
          role="tabpanel"
          tabIndex={0}
          className="grid gap-12 px-5 py-6 outline-none xl:max-h-[calc(100vh-14rem)] xl:min-h-[28rem] xl:overflow-y-auto"
        >
          {questions.map((q) => (
            <article key={q.number} className="mx-auto w-full max-w-[720px]">
              <div className="flex items-center gap-3">
                <h3 className="text-[22px] leading-tight font-semibold">Question {q.number}</h3>
                <MarksPill marks={q.marks ?? null} />
              </div>
              {q.topics.length > 0 && <p className="mt-1 text-[15px] text-ink-muted">{q.topics.join(" · ")}</p>}
              <div className="mt-4">
                <PreviewBody doc={doc} question={q} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function PreviewBody({ doc, question }: { doc: Doc; question: ParsedQuestion }) {
  if (doc === "markscheme") return <MarkSchemeTable rows={toMarkSchemeRows(question, { showGuidance: true })} />;
  if (doc === "solution") return <QuestionHtml html={renderWorkedSolution(question)} className="worked-solution" />;
  return <QuestionHtml html={renderQuestionHtml(question)} className="question-body" />;
}
