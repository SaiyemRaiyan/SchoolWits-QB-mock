/**
 * POST   /api/admin/papers/parse      { qpTex, qaTex?, images?, subject?, commit? }
 * DELETE /api/admin/papers/:paperKey  a paper, its questions and module links
 *
 * Parse reads the .tex with backend/src/extract, the same code the old
 * parse-paper Edge Function ran. Without `commit` it only returns what it
 * read, with warnings, for the preview. With `commit: true` it parses AGAIN
 * and saves that: the database only ever holds what the parser produced, never
 * a tree the browser sent.
 *
 * `images` maps the file names the .tex uses to figure URLs, uploaded first
 * through /api/admin/figures/paper. The parser puts those URLs into the content.
 */
import { Router } from "express";
import { z } from "zod";

import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { HttpError } from "../../http/validate.js";
import { extractPaper, flattenQuestion } from "../../../vendor/backend/server.js";

const TEX_LIMIT = 4 * 1024 * 1024;

const ParseBody = z.object({
  qpTex: z.string().min(1, "qpTex is required.").max(TEX_LIMIT),
  qaTex: z.string().max(TEX_LIMIT).nullish(),
  images: z.record(z.string().max(200), z.url().max(500)).default({}),
  subject: z.string().max(100).nullish(),
  commit: z.boolean().default(false),
});

type Warning = { code: string; message: string };

export function paperRoutes(config: Config, db: Db): Router {
  const router = Router();
  const filesBase = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/`;

  router.post("/parse", async (req, res) => {
    const parsedBody = ParseBody.safeParse(req.body);
    if (!parsedBody.success) throw new HttpError(400, z.prettifyError(parsedBody.error));
    const { qpTex, qaTex, images, subject, commit } = parsedBody.data;

    const parsed = extractPaper({ questions: qpTex, answers: qaTex ?? undefined, images });
    if (!parsed.paper) {
      res.status(422).json({
        error:
          "No \\examq{...} headers found, or the paper id could not be read. " +
          "See templates/README.md for the expected format.",
        warnings: parsed.warnings,
      });
      return;
    }
    // Serious warnings are shown, not refused: the admin decides whether to save.
    if (!commit) {
      res.json({ ...parsed, committed: false });
      return;
    }

    const meta = parsed.paper;
    const year = String(meta.year);
    const warnings: Warning[] = [...parsed.warnings];
    const client = await db.connect();
    let paperId: number;
    try {
      await client.query("begin");
      const paper = await client.query<{ id: string }>(
        `insert into papers (subject, subject_code, paper, variant, session, year, label)
         values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (paper_key) do update set subject = excluded.subject, label = excluded.label
         returning id`,
        [
          subject?.trim() || meta.subjectCode,
          meta.subjectCode,
          meta.paper,
          meta.variant,
          meta.session,
          year,
          `${meta.subjectCode}/${meta.paper}${meta.variant}/${meta.session}/${year.slice(-2)}`,
        ],
      );
      paperId = Number(paper.rows[0]!.id);

      // Upsert: uploading a paper again (say, to add its answers) updates it.
      for (const q of parsed.questions) {
        await client.query(
          `insert into questions (paper_id, question_number, kind, topics, marks, ref, q_text, content)
           values ($1, $2, $3, $4, $5, $6, $7, $8)
           on conflict (paper_id, question_number) do update set
             kind = excluded.kind, topics = excluded.topics, marks = excluded.marks,
             ref = excluded.ref, q_text = excluded.q_text, content = excluded.content`,
          [
            paperId,
            q.number,
            q.kind,
            q.topics,
            q.marks,
            `${meta.paperId} -- Q${q.number}`,
            flattenQuestion(q),
            JSON.stringify(q),
          ],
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
    for (const [filename, url] of Object.entries(images)) {
      if (!url.startsWith(filesBase)) continue;
      try {
        await db.query(
          `insert into paper_images (paper_id, filename, storage_path, public_url)
           values ($1, $2, $3, $4)
           on conflict (storage_path) do update set paper_id = excluded.paper_id,
             filename = excluded.filename, public_url = excluded.public_url`,
          [paperId, filename, url.slice(filesBase.length), url],
        );
      } catch (err) {
        warnings.push({ code: "missing-image", message: `${filename}: ${(err as Error).message}` });
      }
    }

    res.json({ ...parsed, warnings, committed: true, paperId, questionCount: parsed.questions.length });
  });

  router.delete("/:paperKey", async (req, res) => {
    // Questions, figures records and module links go with it (on delete cascade).
    const { rowCount } = await db.query("delete from papers where paper_key = $1", [req.params.paperKey]);
    if (!rowCount) throw new HttpError(404, "No such paper");
    res.json({ deleted: rowCount });
  });

  return router;
}
