/**
 * POST /api/admin/questions/:id/edit   edit one question, in the bank or as one module's copy
 * PUT  /api/admin/questions/video      { uid, videoId, videoUrl }
 *
 * The edit body, as the old update-question Edge Function took it:
 *   {}                         -> what is editable (the leaf list)
 *   { edits }                  -> apply { path, value } edits
 *   { addFigure: {container} } -> append an empty figure there
 *   { moduleId, ... }          -> the same, on that module's own copy
 *   { moduleId, reset: true }  -> drop the module's copy
 *
 * The browser never sends a content tree. packages/parser/src/edit applies each edit to
 * the content already in the database, and accepts a path only if it is
 * already an editable leaf, so the shape the parser produced cannot change.
 *
 * A module's copy is copy-on-write: its first edit fills
 * module_questions.content_override; the question in the bank is never
 * touched on that path.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { HttpError, zodMessage } from "../../http/validate.js";
import {
  addFigure,
  applyEdits,
  collectLeaves,
  EditError,
  flattenQuestion,
  listFigureContainers,
} from "@schoolwits/parser";
import { PAPER_COLUMNS, QUESTION_COLUMNS, toQuestion, type QuestionRow } from "../mappers.js";

const EditBody = z.object({
  moduleId: z.number().int().positive().nullish(),
  edits: z.unknown().optional(),
  addFigure: z.object({ container: z.unknown() }).optional(),
  reset: z.boolean().optional(),
});

const VideoBody = z.object({
  uid: z.string().min(3).max(300),
  videoId: z.string().max(20).default(""),
  videoUrl: z.string().max(500).default(""),
});

type Content = Record<string, unknown>;

/** The library's own refusals (a path that is not a leaf...) are the caller's fault: 422. */
function edit<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof EditError) throw new HttpError(422, err.message);
    throw err;
  }
}

export function questionAdminRoutes(db: Db): Router {
  const router = Router();

  router.post("/:id/edit", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "A numeric question id is required.");
    const parsed = EditBody.safeParse(req.body ?? {});
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const body = parsed.data;
    const moduleId = body.moduleId ?? null;

    // Always read the stored question: edits apply to it, never to a copy the browser kept.
    const { rows } = await db.query<{ id: string; ref: string; content: Content }>(
      "select id, ref, content from questions where id = $1",
      [id],
    );
    const row = rows[0];
    if (!row) throw new HttpError(404, `Question ${id} does not exist.`);
    const head = { id: Number(row.id), ref: row.ref };

    /* ---------------------------------------------- one module's copy */
    if (moduleId !== null) {
      const link = await db.query<{ content_override: Content | null }>(
        "select content_override from module_questions where module_id = $1 and question_id = $2",
        [moduleId, id],
      );
      // Without the link, an override would hang off a question that is not in the module.
      if (!link.rows[0]) throw new HttpError(404, `Question ${id} is not in module ${moduleId}.`);
      const override = link.rows[0].content_override;
      const base = override ?? row.content;
      const writeOverride = (content: Content | null) =>
        db.query("update module_questions set content_override = $3 where module_id = $1 and question_id = $2", [
          moduleId,
          id,
          content === null ? null : JSON.stringify(content),
        ]);

      if (body.reset === true) {
        await writeOverride(null);
        res.json({
          ...head,
          moduleId,
          edited: false,
          saved: true,
          content: row.content,
          leaves: collectLeaves(row.content),
          figureContainers: listFigureContainers(row.content),
        });
        return;
      }
      if (body.addFigure) {
        const { content } = edit(() => addFigure(base, body.addFigure!.container));
        await writeOverride(content as Content);
        res.json({
          ...head,
          moduleId,
          saved: true,
          edited: true,
          content,
          leaves: collectLeaves(content),
          figureContainers: listFigureContainers(content),
        });
        return;
      }
      if (body.edits === undefined) {
        res.json({
          ...head,
          moduleId,
          edited: override !== null,
          leaves: collectLeaves(base),
          figureContainers: listFigureContainers(base),
        });
        return;
      }
      const { content, applied } = edit(() => applyEdits(base, body.edits));
      if (applied === 0) {
        res.json({ ...head, moduleId, applied: 0, saved: false, edited: override !== null, content: base, leaves: collectLeaves(base) });
        return;
      }
      // A module's copy is not searched, so nothing derived needs recomputing.
      await writeOverride(content as Content);
      res.json({
        ...head,
        moduleId,
        applied,
        saved: true,
        edited: true,
        content,
        leaves: collectLeaves(content),
        figureContainers: listFigureContainers(content),
      });
      return;
    }

    /* ---------------------------------------------- the question in the bank */
    if (body.reset === true) throw new HttpError(400, "reset only applies to a module copy — pass moduleId.");

    // search_vector is built from q_text, not content: q_text is rebuilt with every write.
    const writeQuestion = (content: Content) =>
      db.query(
        `update questions set content = $2, q_text = $3, marks = coalesce($4, marks),
           topics = coalesce($5, topics), kind = coalesce($6, kind) where id = $1`,
        [id, JSON.stringify(content), flattenQuestion(content as never), content.marks ?? null, content.topics ?? null, content.kind ?? null],
      );

    if (body.addFigure) {
      const { content } = edit(() => addFigure(row.content, body.addFigure!.container));
      await writeQuestion(content as Content);
      res.json({
        ...head,
        saved: true,
        content,
        leaves: collectLeaves(content),
        figureContainers: listFigureContainers(content),
      });
      return;
    }
    if (body.edits === undefined) {
      res.json({ ...head, leaves: collectLeaves(row.content), figureContainers: listFigureContainers(row.content) });
      return;
    }
    const { content, applied } = edit(() => applyEdits(row.content, body.edits));
    if (applied === 0) {
      res.json({ ...head, applied: 0, saved: false, leaves: collectLeaves(row.content) });
      return;
    }
    await writeQuestion(content as Content);
    res.json({
      ...head,
      applied,
      saved: true,
      content,
      leaves: collectLeaves(content),
      figureContainers: listFigureContainers(content),
    });
  });

  /**
   * Both columns are written every time: video_url wins when both are set, so
   * writing only the chosen one would leave a forgotten video behind.
   */
  router.put("/video", async (req, res) => {
    const parsed = VideoBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const { uid, videoId, videoUrl } = parsed.data;
    if (videoId && !/^[A-Za-z0-9_-]{11}$/.test(videoId)) throw new HttpError(400, "A YouTube id is 11 characters.");
    if (videoUrl && !videoUrl.startsWith("https://")) throw new HttpError(400, "The video address must start with https://");
    const at = uid.lastIndexOf("::");
    const paperKey = uid.slice(0, at);
    const number = Number(uid.slice(at + 2));
    if (at < 1 || !Number.isInteger(number)) throw new HttpError(400, "Not a question uid");

    const { rows } = await db.query<QuestionRow & Record<string, unknown>>(
      `with updated as (
         update questions q set video_id = $3, video_url = $4
           from papers p
          where p.id = q.paper_id and p.paper_key = $1 and q.question_number = $2
          returning q.*
       )
       select ${QUESTION_COLUMNS("q")}, ${PAPER_COLUMNS("p")} from updated q join papers p on p.id = q.paper_id`,
      [paperKey, number, videoId, videoUrl],
    );
    if (!rows[0]) throw new HttpError(404, "No such question");
    res.json(toQuestion(rows[0], { admin: true }));
  });

  return router;
}
