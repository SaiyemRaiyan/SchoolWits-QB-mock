/**
 * POST   /api/admin/papers/parse      { qpTex, qaTex?, images?, subject?, commit? }
 * DELETE /api/admin/papers/:paperKey  a paper, its questions and module links
 *
 * Parse reads the .tex with packages/parser/src/extract, the same code the old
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
import { HttpError, zodMessage } from "../../http/validate.js";
import { extractPaper } from "@schoolwits/parser";

import { savePaper } from "../uploads/save.js";

const TEX_LIMIT = 4 * 1024 * 1024;

const ParseBody = z.object({
  qpTex: z.string().min(1, "qpTex is required.").max(TEX_LIMIT),
  qaTex: z.string().max(TEX_LIMIT).nullish(),
  images: z.record(z.string().max(200), z.url().max(500)).default({}),
  subject: z.string().max(100).nullish(),
  commit: z.boolean().default(false),
});


export function paperRoutes(config: Config, db: Db): Router {
  const router = Router();
  const filesBase = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/`;

  router.post("/parse", async (req, res) => {
    const parsedBody = ParseBody.safeParse(req.body);
    if (!parsedBody.success) throw new HttpError(400, zodMessage(parsedBody.error));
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

    const saved = await savePaper(db, parsed, { subject, images, filesBase });
    res.json({ ...parsed, warnings: saved.warnings, committed: true, paperId: saved.paperId, questionCount: saved.questionCount });
  });

  router.delete("/:paperKey", async (req, res) => {
    // Questions, figures records and module links go with it (on delete cascade).
    const { rowCount } = await db.query("delete from papers where paper_key = $1", [req.params.paperKey]);
    if (!rowCount) throw new HttpError(404, "No such paper");
    res.json({ deleted: rowCount });
  });

  return router;
}
