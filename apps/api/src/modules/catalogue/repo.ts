/**
 * Papers, syllabuses and the filter values: the small reference data every
 * page loads.
 */
import type { Db } from "../../db.js";
import { uniqSorted } from "../../http/validate.js";
import { toPaper, type PaperRow } from "../mappers.js";

export async function listPapers(db: Db) {
  const { rows } = await db.query<PaperRow>("select * from papers order by id");
  return rows.map(toPaper);
}

export async function listSyllabuses(db: Db) {
  // The order is the catalogue's own: sort_order is editable data.
  const { rows } = await db.query<{
    code: string;
    title: string;
    qualification: string;
    board: string;
    sort_order: number;
  }>("select code, title, qualification, board, sort_order from syllabuses order by qualification, sort_order");
  return rows.map((r) => ({
    code: r.code,
    title: r.title,
    qualification: r.qualification,
    board: r.board,
    sortOrder: r.sort_order,
  }));
}

/** The distinct values the filters offer, and the two counts the landing page shows. */
export async function facets(db: Db) {
  const [papers, topics] = await Promise.all([
    db.query<Pick<PaperRow, "subject" | "paper" | "variant" | "session" | "year">>(
      "select subject, paper, variant, session, year from papers",
    ),
    db.query<{ topics: string[] }>("select topics from questions"),
  ]);
  const p = papers.rows;
  return {
    subjects: uniqSorted(p.map((r) => r.subject)),
    papers: uniqSorted(p.map((r) => r.paper)),
    variants: uniqSorted(p.map((r) => r.variant)),
    sessions: uniqSorted(p.map((r) => r.session)),
    years: uniqSorted(p.map((r) => r.year)).sort((a, b) => Number(b) - Number(a)),
    // A question has several topics: the list is the union of all of them.
    topics: uniqSorted(topics.rows.flatMap((r) => r.topics)),
    paperCount: p.length,
    questionCount: topics.rows.length,
  };
}

/** The topics of one subject's questions, for the landing page's topic picker. */
export async function topicsForSubject(db: Db, subject: string) {
  const { rows } = await db.query<{ topics: string[] }>(
    "select q.topics from questions q join papers p on p.id = q.paper_id where p.subject = $1",
    [subject],
  );
  return uniqSorted(rows.flatMap((r) => r.topics));
}
