import { getJson } from "./client";
import type { Question } from "./types";

export type SearchFilters = {
  subject?: string;
  paper?: string;
  variant?: string;
  session?: string;
  year?: string;
  topic?: string;
  text?: string;
};

const byPaperThenNumber = (a: Question, b: Question) =>
  a.paperKey === b.paperKey ? a.id - b.id : a.paperKey.localeCompare(b.paperKey);

/** Filtering runs in Postgres; the generated search_vector holds the flattened text. */
export async function searchQuestions(filters: SearchFilters = {}): Promise<Question[]> {
  const found = await getJson<Question[]>("/api/questions", {
    subject: filters.subject,
    paper: filters.paper,
    variant: filters.variant,
    session: filters.session,
    year: filters.year,
    topic: filters.topic,
    text: filters.text,
  });
  return found.sort(byPaperThenNumber);
}

/**
 * The papers that have at least one question on a topic. The landing page
 * hands over a subject and a topic, and offering a paper with none of that
 * topic in it leads to an empty page.
 */
export async function getPaperKeysForTopic(subject: string, topic: string): Promise<Set<string>> {
  return new Set(await getJson<string[]>("/api/questions/paper-keys", { subject, topic }));
}

/** Every question with its content. The module builder filters client-side,
    so it needs the whole pool rather than one query per filter change. */
export function getAllQuestions(): Promise<Question[]> {
  return getJson<Question[]>("/api/questions");
}

export async function getQuestionsByPaperKey(paperKey: string): Promise<Question[]> {
  const found = await getJson<Question[]>("/api/questions", { paperKey });
  return found.sort((a, b) => a.id - b.id);
}

/** True once the user has narrowed to something worth fetching. */
export function hasAnyFilter(f: SearchFilters): boolean {
  return Boolean(
    f.subject || f.paper || f.variant || f.session || f.year || f.topic || (f.text || "").trim(),
  );
}

/**
 * How many filters besides the subject must be set before questions show.
 *
 * A subject alone is 40-odd questions per paper from every year at once,
 * which reads as noise, not a paper. Two more choices (a paper, a session, a
 * year, a topic...) is enough to land on one paper or one topic.
 */
export const MIN_NARROWING = 2;

/** The filters that count toward MIN_NARROWING. A search term counts as one:
    typing a word is a real narrowing, and refusing it would make the search
    box look broken. */
export function narrowingCount(f: SearchFilters): number {
  return [f.paper, f.variant, f.session, f.year, f.topic, (f.text || "").trim()].filter(Boolean)
    .length;
}

/** The single rule for "show questions yet". The search hook and the screen
    both read it, so nothing is fetched while the screen says "keep choosing". */
export function resultsReady(f: SearchFilters): boolean {
  return Boolean(f.subject) && narrowingCount(f) >= MIN_NARROWING;
}

/** What is still missing, in words the empty state can print. */
export function whatIsMissing(f: SearchFilters): { subject: boolean; more: number } {
  return {
    subject: !f.subject,
    more: Math.max(MIN_NARROWING - narrowingCount(f), 0),
  };
}

export function paperLabel(p: {
  subjectCode?: string;
  paper: string;
  variant: string;
  session: string;
  year: string | number;
}): string {
  return `${p.subjectCode ? p.subjectCode + "/" : ""}${p.paper}${p.variant}/${p.session}/${String(p.year).slice(-2)}`;
}
