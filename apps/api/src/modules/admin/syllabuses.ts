/**
 * GET    /api/admin/syllabuses          the subject catalogue, with paper counts
 * POST   /api/admin/syllabuses          add a subject { code, title, qualification, board?, sortOrder? }
 * PUT    /api/admin/syllabuses/:code    change its title, qualification, board or order
 * DELETE /api/admin/syllabuses/:code    remove it; refused while papers use the code
 *
 * The catalogue decides which subjects Browse lists, under which
 * qualification (O Level, IGCSE, A Level...). A paper whose code is not in it
 * is in the bank but has no subject to sit under.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { HttpError, zodMessage } from "../../http/validate.js";

// The table's own check (migrations/0001_init.sql): Cambridge codes are four digits.
const Code = z.string().trim().regex(/^[0-9]{4}$/, "A syllabus code is four digits, e.g. 5054.");

const Fields = z.object({
  title: z.string().trim().min(1, "Give the subject a name.").max(100, "The name is over 100 characters."),
  qualification: z
    .string()
    .trim()
    .min(1, "Choose a qualification, e.g. O Level or IGCSE.")
    .max(60, "The qualification is over 60 characters."),
  board: z.string().trim().min(1, "Give the exam board.").max(60, "The board is over 60 characters.").default("Cambridge"),
  sortOrder: z.number().int("The order is a whole number.").min(0).max(9999).default(0),
});

const AddBody = Fields.extend({ code: Code });

function codeParam(raw: unknown): string {
  const parsed = Code.safeParse(raw);
  if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
  return parsed.data;
}

type Row = { code: string; title: string; qualification: string; board: string; sort_order: number; papers: number };

const toSyllabus = (r: Row) => ({
  code: r.code,
  title: r.title,
  qualification: r.qualification,
  board: r.board,
  sortOrder: r.sort_order,
  paperCount: r.papers,
});

export function syllabusAdminRoutes(db: Db): Router {
  const router = Router();

  const one = async (code: string) => {
    const { rows } = await db.query<Row>(
      `select s.code, s.title, s.qualification, s.board, s.sort_order,
              (select count(*)::int from papers p where p.subject_code = s.code) as papers
         from syllabuses s where s.code = $1`,
      [code],
    );
    return rows[0] ? toSyllabus(rows[0]) : null;
  };

  router.get("/", async (_req, res) => {
    const { rows } = await db.query<Row>(
      `select s.code, s.title, s.qualification, s.board, s.sort_order,
              (select count(*)::int from papers p where p.subject_code = s.code) as papers
         from syllabuses s order by s.board, s.qualification, s.sort_order, s.code`,
    );
    // Codes papers use that the catalogue lacks: the ones to add.
    const missing = await db.query<{ code: string; subject: string; papers: number }>(
      `select p.subject_code as code, min(p.subject) as subject, count(*)::int as papers
         from papers p left join syllabuses s on s.code = p.subject_code
        where s.code is null and p.subject_code <> ''
        group by p.subject_code order by p.subject_code`,
    );
    res.json({ syllabuses: rows.map(toSyllabus), missing: missing.rows });
  });

  router.post("/", async (req, res) => {
    const parsed = AddBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const s = parsed.data;
    const { rowCount } = await db.query(
      `insert into syllabuses (code, title, qualification, board, sort_order)
       values ($1, $2, $3, $4, $5) on conflict (code) do nothing`,
      [s.code, s.title, s.qualification, s.board, s.sortOrder],
    );
    if (!rowCount) throw new HttpError(409, `${s.code} is already in the catalogue. Edit it instead.`);
    res.status(201).json(await one(s.code));
  });

  router.put("/:code", async (req, res) => {
    const code = codeParam(req.params.code);
    const parsed = Fields.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const s = parsed.data;
    const { rowCount } = await db.query(
      `update syllabuses set title = $2, qualification = $3, board = $4, sort_order = $5 where code = $1`,
      [code, s.title, s.qualification, s.board, s.sortOrder],
    );
    if (!rowCount) throw new HttpError(404, `${code} is not in the catalogue.`);
    res.json(await one(code));
  });

  router.delete("/:code", async (req, res) => {
    const code = codeParam(req.params.code);
    const current = await one(code);
    if (!current) throw new HttpError(404, `${code} is not in the catalogue.`);
    if (current.paperCount > 0) {
      throw new HttpError(
        409,
        `${code} has ${current.paperCount} paper${current.paperCount === 1 ? "" : "s"} in the bank. Delete those first, or keep the subject.`,
      );
    }
    await db.query("delete from syllabuses where code = $1", [code]);
    res.status(204).end();
  });

  return router;
}
