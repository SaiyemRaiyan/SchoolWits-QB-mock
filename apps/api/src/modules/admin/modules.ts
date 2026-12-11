/**
 * PUT    /api/admin/modules                 save a module (new when there is no id) -> { id }
 * POST   /api/admin/modules/:id/questions   { questionPk, sortOrder } link one question
 * DELETE /api/admin/modules/:id             a module and its links
 *
 * Saving links the questions by uid, in order. Links are upserted and the rest
 * pruned, never deleted and re-made: a module's edited copy of a question
 * lives on its link and would be lost.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { HttpError, zodMessage } from "../../http/validate.js";

const SaveBody = z.object({
  id: z.number().int().positive().nullish(),
  title: z.string().trim().min(1, "A module needs a title.").max(200),
  subject: z.string().max(100).default(""),
  topics: z.array(z.string().max(200)).max(200).default([]),
  description: z.string().max(5000).default(""),
  premium: z.boolean().default(false),
  price: z.number().min(0).max(1_000_000).default(0),
  currency: z.string().max(10).default("৳"),
  questionUids: z.array(z.string().max(300)).max(1000).default([]),
});

const LinkBody = z.object({
  questionPk: z.number().int().positive(),
  sortOrder: z.number().int().min(0).default(0),
});

const positiveId = (value: unknown, what: string) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${what} must be a positive whole number`);
  return n;
};

export function moduleAdminRoutes(db: Db): Router {
  const router = Router();

  router.put("/", async (req, res) => {
    const parsed = SaveBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const m = parsed.data;
    // The builder derives topics from the picked questions, where they repeat.
    const topics = Array.from(new Set(m.topics.map((t) => t.trim()).filter(Boolean)));
    const price = m.premium ? m.price : 0;
    const uids = Array.from(new Set(m.questionUids));

    const client = await db.connect();
    try {
      await client.query("begin");

      // Refuse on an incomplete read: a uid that did not resolve looks like one
      // the admin removed, and pruning would delete its link and its edits.
      const found = await client.query<{ id: string; uid: string }>(
        `select q.id, p.paper_key || '::' || q.question_number as uid
           from questions q join papers p on p.id = q.paper_id
          where p.paper_key || '::' || q.question_number = any($1::text[])`,
        [uids],
      );
      const byUid = new Map(found.rows.map((r) => [r.uid, Number(r.id)]));
      const missing = uids.filter((u) => !byUid.has(u));
      if (missing.length) {
        throw new HttpError(
          422,
          `Refusing to save: ${missing.length} of ${uids.length} questions could not be found. ` +
            "Saving now would remove them from the module along with any edits made for it. " +
            "Reload the page and try again.",
        );
      }

      const values = [m.title, m.subject, topics, m.description, m.premium, price, m.currency];
      let id: number;
      if (m.id) {
        const updated = await client.query<{ id: string }>(
          `update modules set title = $2, subject = $3, topics = $4, description = $5, premium = $6,
             price = $7, currency = $8 where id = $1 returning id`,
          [m.id, ...values],
        );
        if (!updated.rows[0]) throw new HttpError(404, "No such module");
        id = m.id;
      } else {
        const created = await client.query<{ id: string }>(
          `insert into modules (title, subject, topics, description, premium, price, currency)
           values ($1, $2, $3, $4, $5, $6, $7) returning id`,
          values,
        );
        id = Number(created.rows[0]!.id);
      }

      const ids = uids.map((u) => byUid.get(u)!);
      for (const [i, questionId] of ids.entries()) {
        await client.query(
          `insert into module_questions (module_id, question_id, sort_order) values ($1, $2, $3)
           on conflict (module_id, question_id) do update set sort_order = excluded.sort_order`,
          [id, questionId, i],
        );
      }
      await client.query("delete from module_questions where module_id = $1 and not (question_id = any($2::bigint[]))", [
        id,
        ids,
      ]);

      await client.query("commit");
      res.json({ id });
    } catch (err) {
      await client.query("rollback");
      throw err;
    } finally {
      client.release();
    }
  });

  // Links one question without touching the others, so an edited copy can hang off it.
  router.post("/:id/questions", async (req, res) => {
    const id = positiveId(req.params.id, "The module id");
    const parsed = LinkBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const exists = await db.query(
      "select 1 from modules m, questions q where m.id = $1 and q.id = $2",
      [id, parsed.data.questionPk],
    );
    if (!exists.rowCount) throw new HttpError(404, "No such module or question");
    await db.query(
      `insert into module_questions (module_id, question_id, sort_order) values ($1, $2, $3)
       on conflict (module_id, question_id) do nothing`,
      [id, parsed.data.questionPk, parsed.data.sortOrder],
    );
    res.status(204).end();
  });

  router.delete("/:id", async (req, res) => {
    const { rowCount } = await db.query("delete from modules where id = $1", [positiveId(req.params.id, "The module id")]);
    if (!rowCount) throw new HttpError(404, "No such module");
    res.status(204).end();
  });

  return router;
}
