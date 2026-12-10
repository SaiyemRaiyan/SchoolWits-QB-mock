"use client";

import { useEffect, useId, useState } from "react";

import { QueryLink } from "@/components/browse/query-link";
import { Code } from "@/components/ds/chip";
import { PressButton } from "@/components/ds/press-button";
import { DocTabs } from "@/components/viewer/doc-tabs";
import { MarksPill } from "@/components/viewer/marks-pill";
import { docsFor, QuestionDocument, type Doc } from "@/components/viewer/question-document";
import { getModuleQuestions, type Module, type ModuleQuestion } from "@/lib/api";
import { paperName, sessionLabel } from "@/lib/paper-format";

import { ModuleCover, priceLabel } from "./module-cover";

type ModuleDetailProps = { module: Module; owned: boolean; onUnlock: () => void };

/**
 * One module. Owned (or free): every question with its own Question / Mark
 * scheme / Solution tabs. Not owned: the first question open as a preview,
 * the rest listed but not shown. (The API still sends them: the lock is
 * presentation until real payments exist, like the purchase flag itself.)
 */
export function ModuleDetail({ module: m, owned, onUnlock }: ModuleDetailProps) {
  const [questions, setQuestions] = useState<{ id: number; list: ModuleQuestion[] | null } | null>(null);

  useEffect(() => {
    let alive = true;
    getModuleQuestions(m.id).then(
      (list) => alive && setQuestions({ id: m.id, list }),
      (err) => {
        console.error("Modules: could not load the module:", err);
        if (alive) setQuestions({ id: m.id, list: null });
      },
    );
    return () => {
      alive = false;
    };
  }, [m.id]);

  const fresh = questions?.id === m.id ? questions : null;
  const count = m.questionUids.length;

  return (
    <article>
      <QueryLink href="/modules" className="flex h-12 items-center text-[15px] font-semibold text-brand">
        ← All modules
      </QueryLink>

      <header className="mt-2 grid gap-6 md:grid-cols-[320px_minmax(0,1fr)] md:items-center">
        <ModuleCover module={m} />
        <div>
          <h1 className="text-[28px] leading-tight font-semibold text-ink md:text-[32px]">{m.title}</h1>
          <p className="mt-1 text-[17px] text-ink-muted">
            {m.subject || "All subjects"} · {count} question{count === 1 ? "" : "s"}
          </p>
          {m.description && <p className="mt-3 max-w-[60ch] text-[17px] text-ink">{m.description}</p>}
          {m.topics.length > 0 && <p className="mt-2 text-[15px] text-ink-muted">{m.topics.join(" · ")}</p>}
          {!owned && (
            <PressButton onClick={onUnlock} className="mt-5">
              Unlock all {count} for {priceLabel(m)}
            </PressButton>
          )}
        </div>
      </header>

      <div className="mx-auto mt-12 max-w-[720px]">
        {!fresh ? (
          <p className="py-10 text-center text-[15px] text-ink-muted" aria-live="polite">
            Loading questions…
          </p>
        ) : !fresh.list ? (
          <p className="py-10 text-center text-[15px] text-bad">Could not load the questions. Please refresh the page.</p>
        ) : (
          <div className="grid gap-14">
            {fresh.list.map((q, i) =>
              owned || i === 0 ? (
                <ModuleQuestionView key={q.uid} question={q} number={i + 1} preview={!owned} />
              ) : null,
            )}
            {!owned && fresh.list.length > 1 && (
              <section aria-labelledby="locked-h" className="rounded-[16px] bg-brand-tint p-5 md:p-6">
                <h2 id="locked-h" className="text-xl font-semibold text-ink">
                  {fresh.list.length - 1} more question{fresh.list.length === 2 ? "" : "s"} in this module
                </h2>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {fresh.list.slice(1).map((q, i) => (
                    <li key={q.uid} className="flex items-center gap-3 px-1 py-3 text-[15px]">
                      <span className="w-8 font-semibold text-ink">{i + 2}</span>
                      <span className="min-w-0 flex-1 truncate text-ink-muted">{q.topic || paperName(q)}</span>
                      {q.marks != null && <Code className="text-ink-muted">[{q.marks}]</Code>}
                    </li>
                  ))}
                </ul>
                <PressButton onClick={onUnlock} className="mt-5">
                  Unlock for {priceLabel(m)}
                </PressButton>
              </section>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function ModuleQuestionView({ question: q, number, preview }: { question: ModuleQuestion; number: number; preview: boolean }) {
  const [doc, setDoc] = useState<Doc>("question");
  const panelId = useId();

  return (
    <section aria-label={`Question ${number}`}>
      {preview && <p className="mb-2 text-[15px] font-semibold text-ok">Free preview</p>}
      <div className="flex items-center gap-3">
        <h2 className="text-[26px] leading-tight font-semibold text-ink">Question {number}</h2>
        <MarksPill marks={q.marks} />
      </div>
      <p className="mt-1 text-[15px] text-ink-muted">
        From <Code>{q.subjectCode}</Code> {paperName(q)} · {sessionLabel(q)}, question {q.id}
        {q.topic && ` · ${q.topic}`}
      </p>
      <div className="mt-4">
        <DocTabs docs={docsFor(q)} value={doc} onChange={setDoc} label={`Question ${number}`} panelId={panelId} />
      </div>
      <div id={panelId} role="tabpanel" className="mt-5">
        <QuestionDocument question={q} doc={doc} />
      </div>
    </section>
  );
}
