"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Code } from "@/components/ds/chip";
import { searchQuestions, type Question, type SearchFilters } from "@/lib/api";
import { paperHref, paperName, sessionLabel } from "@/lib/paper-format";

const PAGE = 40;

/** Questions matching a topic or words, each one link into its paper. */
export function QuestionResults({
  filters,
  keep = () => true,
  titleOf,
}: {
  filters: SearchFilters;
  /** Client-side narrowing by the page's year / session / paper chips. */
  keep?: (q: Question) => boolean;
  titleOf: (code: string) => string;
}) {
  const key = JSON.stringify(filters);
  const [result, setResult] = useState<{ key: string; questions: Question[]; failed: boolean } | null>(null);
  const [limit, setLimit] = useState({ key, n: PAGE });

  useEffect(() => {
    let alive = true;
    searchQuestions(filters).then(
      (questions) => alive && setResult({ key, questions, failed: false }),
      (err) => {
        console.error("Browse: question search failed:", err);
        if (alive) setResult({ key, questions: [], failed: true });
      },
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const fresh = result?.key === key ? result : null;
  if (!fresh) {
    return (
      <p className="py-10 text-center text-[15px] text-ink-muted" aria-live="polite">
        Searching…
      </p>
    );
  }
  if (fresh.failed) {
    return <p className="py-10 text-center text-[15px] text-bad">Could not search right now. Please try again.</p>;
  }

  const found = fresh.questions.filter(keep);
  const shown = found.slice(0, limit.key === key ? limit.n : PAGE);

  if (!found.length) {
    return <p className="py-10 text-center text-[15px] text-ink-muted">No questions match. Try fewer words or clear a filter.</p>;
  }

  return (
    <div>
      <p className="text-[15px] text-ink-muted" aria-live="polite">
        {found.length} question{found.length === 1 ? "" : "s"}
      </p>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {shown.map((q) => (
          <li key={q.uid}>
            <Link
              href={paperHref(q.paperKey, q.id)}
              className="block px-4 py-4 hover:bg-brand-tint focus-visible:outline-2 focus-visible:outline-brand"
            >
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[16px] font-semibold text-ink">Question {q.id}</span>
                <span className="text-sm text-ink-muted">
                  {titleOf(q.subjectCode)} · {paperName(q)} · {sessionLabel(q)}
                </span>
                {q.marks != null && <Code className="ml-auto text-ink-muted">[{q.marks}]</Code>}
              </span>
              {q.qText && <span className="mt-1 line-clamp-2 block text-[15px] text-ink">{q.qText}</span>}
              {q.topic && <span className="mt-1 block text-sm text-ink-muted">{q.topic}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {shown.length < found.length && (
        <button
          type="button"
          onClick={() => setLimit({ key, n: shown.length + PAGE })}
          className="mt-4 h-12 w-full rounded-[12px] border border-edge text-[15px] font-semibold text-brand hover:bg-brand-tint"
        >
          Show more ({found.length - shown.length} left)
        </button>
      )}
    </div>
  );
}
