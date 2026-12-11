/**
 * GET /api/admin/locks/papers                every paper: how many worked
 *                                            solutions and videos it has, and
 *                                            how many of each are shown
 * GET /api/admin/locks/questions?paperKey=   one paper, question by question
 * PUT /api/admin/locks  { paperKey, numbers?, solution?, video? }
 *                                            show (true) or hide (false) the
 *                                            given questions; no `numbers`
 *                                            means the whole paper
 *
 * Worked solutions and videos are paid. They start hidden; toQuestion in
 * mappers.ts removes a hidden one from every public answer.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { HttpError, parseQuery, zodMessage } from "../../http/validate.js";

/** SQL: the question has a worked solution with at least one segment. */
const HAS_SOLUTION = `jsonb_array_length(coalesce(q.content->'answer'->'workedSolution', '[]'::jsonb)) > 0`;
const HAS_VIDEO = `(q.video_id <> '' or q.video_url <> '')`;

const SetBody = z
  .object({
    paperKey: z.string().min(1).max(200),
    numbers: z.array(z.number().int().positive()).max(500).optional(),
    solution: z.boolean().optional(),
    video: z.boolean().optional(),
  })
  .refine((b) => b.solution !== undefined || b.video !== undefined, "Give solution, video or both.");

export function lockRoutes(db: Db): Router {
  const router = Router();

  router.get("/papers", async (_req, res) => {
    const { rows } = await db.query<Record<string, string | number>>(
      `select p.paper_key, p.subject, p.subject_code, p.paper, p.variant, p.session, p.year, p.label,
              count(q.id)::int as questions,
              count(*) filter (where ${HAS_SOLUTION})::int as solutions,
              count(*) filter (where ${HAS_SOLUTION} and q.solution_visible)::int as solutions_shown,
              count(*) filter (where ${HAS_VIDEO})::int as videos,
              count(*) filter (where ${HAS_VIDEO} and q.video_visible)::int as videos_shown
         from papers p left join questions q on q.paper_id = p.id
        group by p.id
        order by p.subject, p.year desc, p.paper_key collate "C"`,
    );
    res.json(
      rows.map((r) => ({
        paperKey: r.paper_key,
        subject: r.subject,
        subjectCode: r.subject_code,
        paper: r.paper,
        variant: r.variant,
        session: r.session,
        year: r.year,
        label: r.label,
        questions: r.questions,
        solutions: r.solutions,
        solutionsShown: r.solutions_shown,
        videos: r.videos,
        videosShown: r.videos_shown,
      })),
    );
  });

  router.get("/questions", async (req, res) => {
    const { paperKey } = parseQuery(z.object({ paperKey: z.string().min(1).max(200) }), req);
    const { rows } = await db.query<{
      question_number: number;
      marks: number;
      topics: string[];
      has_solution: boolean;
      solution_visible: boolean;
      has_video: boolean;
      video_visible: boolean;
    }>(
      `select q.question_number, q.marks, q.topics,
              ${HAS_SOLUTION} as has_solution, q.solution_visible,
              ${HAS_VIDEO} as has_video, q.video_visible
         from questions q join papers p on p.id = q.paper_id
        where p.paper_key = $1
        order by q.question_number`,
      [paperKey],
    );
    res.json(
      rows.map((r) => ({
        number: r.question_number,
        marks: r.marks,
        topics: r.topics,
        hasSolution: r.has_solution,
        solutionVisible: r.solution_visible,
        hasVideo: r.has_video,
        videoVisible: r.video_visible,
      })),
    );
  });

  router.put("/", async (req, res) => {
    const parsed = SetBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const { paperKey, numbers, solution, video } = parsed.data;
    // coalesce keeps a flag that was not given as it is.
    const { rowCount } = await db.query(
      `update questions q
          set solution_visible = coalesce($3, q.solution_visible),
              video_visible = coalesce($4, q.video_visible)
         from papers p
        where p.id = q.paper_id and p.paper_key = $1
          and ($2::int[] is null or q.question_number = any($2::int[]))`,
      [paperKey, numbers ?? null, solution ?? null, video ?? null],
    );
    if (!rowCount) throw new HttpError(404, "No such paper or question");
    res.json({ updated: rowCount });
  });

  return router;
}
