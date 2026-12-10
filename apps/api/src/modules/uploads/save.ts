/**
 * Writing one read paper to the bank: the paper row, its questions, and the
 * records of its figure files. Used by the parse route and the upload queue.
 */
import type { Db } from "../../db.js";
import { flattenQuestion, type ExtractedPaper } from "@schoolwits/parser";

type Warning = { code: string; message: string };

export type SavedPaper = { paperId: number; paperKey: string; label: string; questionCount: number; warnings: Warning[] };

/** The label papers are listed by, e.g. 5054/22/M/J/16. */
export function paperLabel(meta: NonNullable<ExtractedPaper["paper"]>): string {
  const year = String(meta.year);
  return `${meta.subjectCode}/${meta.paper}${meta.variant}/${meta.session}/${year.slice(-2)}`;
}

/**
 * The subject a new paper files under: what the admin gave, else the name
 * its syllabus already has in the bank (Browse filters by that name), else
 * the code.
 */
export async function subjectFor(db: Db, meta: NonNullable<ExtractedPaper["paper"]>, given?: string | null) {
  if (given?.trim()) return given.trim();
  const { rows } = await db.query<{ subject: string }>(
    "select subject from papers where subject_code = $1 order by id desc limit 1",
    [meta.subjectCode],
  );
  return rows[0]?.subject || meta.subjectCode;
}

/** The paper already in the bank with this code, component and session, if any. */
export async function existingPaper(db: Db, meta: NonNullable<ExtractedPaper["paper"]>): Promise<string | null> {
  const { rows } = await db.query<{ paper_key: string }>(
    `select paper_key from papers
      where subject_code = $1 and paper = $2 and variant = $3 and session = $4 and year = $5
      limit 1`,
    [meta.subjectCode, meta.paper, meta.variant, meta.session, String(meta.year)],
  );
  return rows[0]?.paper_key ?? null;
}

/** Upsert: saving a paper again (to add its answers, say) updates it. */
export async function savePaper(
  db: Db,
  parsed: ExtractedPaper,
  opts: { subject?: string | null; images: Record<string, string>; filesBase: string },
): Promise<SavedPaper> {
  const meta = parsed.paper;
  if (!meta) throw new Error("The paper id could not be read.");
  const year = String(meta.year);
  const warnings: Warning[] = [...parsed.warnings];
  const subject = await subjectFor(db, meta, opts.subject);
  const label = paperLabel(meta);

  const client = await db.connect();
  let paperId: number;
  let paperKey: string;
  try {
    await client.query("begin");
    const paper = await client.query<{ id: string; paper_key: string }>(
      `insert into papers (subject, subject_code, paper, variant, session, year, label)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (paper_key) do update set subject = excluded.subject, label = excluded.label
       returning id, paper_key`,
      [subject, meta.subjectCode, meta.paper, meta.variant, meta.session, year, label],
    );
    paperId = Number(paper.rows[0]!.id);
    paperKey = paper.rows[0]!.paper_key;

    for (const q of parsed.questions) {
      await client.query(
        `insert into questions (paper_id, question_number, kind, topics, marks, ref, q_text, content)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (paper_id, question_number) do update set
           kind = excluded.kind, topics = excluded.topics, marks = excluded.marks,
           ref = excluded.ref, q_text = excluded.q_text, content = excluded.content`,
        [paperId, q.number, q.kind, q.topics, q.marks, `${meta.paperId} -- Q${q.number}`, flattenQuestion(q), JSON.stringify(q)],
      );
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }

  // The figure records only help clean up later; the URLs are already in
  // the content. A failure here is reported, not worth losing the save over.
  for (const [filename, url] of Object.entries(opts.images)) {
    if (!url.startsWith(opts.filesBase)) continue;
    try {
      await db.query(
        `insert into paper_images (paper_id, filename, storage_path, public_url)
         values ($1, $2, $3, $4)
         on conflict (storage_path) do update set paper_id = excluded.paper_id,
           filename = excluded.filename, public_url = excluded.public_url`,
        [paperId, filename, url.slice(opts.filesBase.length), url],
      );
    } catch (err) {
      warnings.push({ code: "missing-image", message: `${filename}: ${(err as Error).message}` });
    }
  }

  return { paperId, paperKey, label, questionCount: parsed.questions.length, warnings };
}
