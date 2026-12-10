/**
 * Questions with their paper, found by filters, by paper or by topic.
 */
import type { Db } from "../../db.js";
import { PAPER_COLUMNS, QUESTION_COLUMNS, toQuestion, type QuestionRow } from "../mappers.js";

export type SearchFilters = {
  subject?: string;
  paper?: string;
  variant?: string;
  session?: string;
  year?: string;
  topic?: string;
  text?: string;
  paperKey?: string;
};

const SELECT = `select ${QUESTION_COLUMNS("q")}, ${PAPER_COLUMNS("p")}
  from questions q join papers p on p.id = q.paper_id`;

/** Every filter given must match. No filter at all returns the whole bank. */
export async function searchQuestions(db: Db, f: SearchFilters, admin = false) {
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    args.push(value);
    where.push(sql.replace("?", `$${args.length}`));
  };

  if (f.subject) add("p.subject = ?", f.subject);
  if (f.paper) add("p.paper = ?", f.paper);
  if (f.variant) add("p.variant = ?", f.variant);
  if (f.session) add("p.session = ?", f.session);
  if (f.year) add("p.year = ?", f.year);
  if (f.paperKey) add("p.paper_key = ?", f.paperKey);
  // One matching topic is enough; @> uses the GIN index on topics.
  if (f.topic) add("q.topics @> array[?]::text[]", f.topic);
  // 'simple' is the config search_vector is built with.
  if (f.text) add("q.search_vector @@ websearch_to_tsquery('simple', ?)", f.text);

  const sql = `${SELECT}${where.length ? ` where ${where.join(" and ")}` : ""}
    order by p.paper_key collate "C", q.question_number, q.id`;
  const { rows } = await db.query<QuestionRow & Record<string, unknown>>(sql, args);
  return rows.map((r) => toQuestion(r, { admin }));
}

/** The papers of a subject with at least one question on a topic. */
export async function paperKeysForTopic(db: Db, subject: string, topic: string) {
  const { rows } = await db.query<{ paper_key: string }>(
    `select distinct p.paper_key from questions q join papers p on p.id = q.paper_id
     where p.subject = $1 and q.topics @> array[$2]::text[] order by 1`,
    [subject, topic],
  );
  return rows.map((r) => r.paper_key);
}
