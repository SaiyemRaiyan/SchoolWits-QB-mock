/**
 * /api/admin/uploads: the upload queue (jobs.ts). Admins only.
 *
 *   GET    /                       the latest jobs, newest first
 *   GET    /:id                    one job, with the parsed paper when in review
 *   POST   /                       { folder, files, mode, replace, subject } -> a job, status uploading
 *   PUT    /:id/files/:n?offset=   a piece of file n (raw body, under 1 MB, in order)
 *   POST   /:id/start              all files are in: queue it
 *   POST   /:id/commit             save a job in review
 *   POST   /:id/retry              queue a failed job again
 *   DELETE /:id                    remove a job and its files
 *
 * Files come in pieces because nginx takes at most 1 MB a request, and many
 * question paper PDFs are bigger.
 */
import { mkdir, rm, stat, appendFile } from "node:fs/promises";
import { join } from "node:path";

import express, { Router, type Request } from "express";
import { z } from "zod";

import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { callerOf } from "../../http/auth.js";
import { HttpError, zodMessage } from "../../http/validate.js";
import { commitJob, inboxOf, LIST_COLUMNS, toJob, type JobRow, type Worker } from "./jobs.js";

const PIECE = 1024 * 1024;
const MAX_FILE = 40 * 1024 * 1024;

const FileName = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[^/\\\0]+\.(tex|pdf)$/i, "Only .tex and .pdf files, by name.")
  .refine((n) => !n.startsWith("."), "Not a hidden file.");

const CreateBody = z.object({
  folder: z.string().max(200).default(""),
  files: z.array(FileName).min(1).max(8),
  mode: z.enum(["auto", "review"]).default("auto"),
  replace: z.boolean().default(false),
  subject: z.string().max(100).default(""),
});

const Id = z.coerce.number().int().positive().max(2 ** 53);

function jobId(req: Request): number {
  const parsed = Id.safeParse(req.params.id);
  if (!parsed.success) throw new HttpError(400, "The job id must be a positive whole number");
  return parsed.data;
}

export function uploadRoutes(config: Config, db: Db, worker: Worker | null): Router {
  const router = Router();

  async function load(id: number): Promise<JobRow> {
    const { rows } = await db.query<JobRow>("select * from upload_jobs where id = $1", [id]);
    if (!rows[0]) throw new HttpError(404, "No such upload");
    return rows[0];
  }

  router.get("/", async (_req, res) => {
    const { rows } = await db.query<JobRow>(`select ${LIST_COLUMNS} from upload_jobs order by id desc limit 500`);
    res.json(rows.map(toJob));
  });

  router.get("/:id", async (req, res) => {
    res.json(toJob(await load(jobId(req))));
  });

  router.post("/", async (req, res) => {
    const parsed = CreateBody.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, zodMessage(parsed.error));
    const { folder, files, mode, replace, subject } = parsed.data;
    if (new Set(files.map((f) => f.toLowerCase())).size !== files.length) throw new HttpError(400, "A file is named twice.");
    if (!files.some((f) => /\.tex$/i.test(f))) throw new HttpError(400, `${folder || "This folder"}: no .tex file.`);
    const caller = await callerOf(req, res, db);
    const { rows } = await db.query<JobRow>(
      `insert into upload_jobs (folder, files, mode, replace_existing, subject, created_by)
       values ($1, $2, $3, $4, $5, $6) returning ${LIST_COLUMNS}`,
      [folder, files, mode, replace, subject.trim(), caller?.user.id ?? null],
    );
    const job = rows[0]!;
    await rm(inboxOf(config, job.id), { recursive: true, force: true });
    await mkdir(inboxOf(config, job.id), { recursive: true });
    res.status(201).json(toJob(job));
  });

  router.put(
    "/:id/files/:n",
    express.raw({ type: () => true, limit: PIECE }),
    async (req, res) => {
      const job = await load(jobId(req));
      if (job.status !== "uploading") throw new HttpError(409, "This upload has already started.");
      const n = Number(req.params.n);
      const name = Number.isInteger(n) ? job.files[n] : undefined;
      if (!name) throw new HttpError(404, "No such file in this upload");
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new HttpError(400, "The body must be a piece of the file.");

      const path = join(inboxOf(config, job.id), name);
      const size = await stat(path).then((s) => s.size, () => 0);
      const offset = Number(req.query.offset ?? 0);
      // In order only: a repeated or skipped piece would corrupt the file.
      if (offset !== size) {
        res.status(409).json({ error: `Expected the piece at ${size}.`, size });
        return;
      }
      if (size + req.body.length > MAX_FILE) throw new HttpError(413, `${name} is over ${MAX_FILE / 1024 / 1024} MB.`);
      await appendFile(path, req.body);
      res.json({ size: size + req.body.length });
    },
  );

  router.post("/:id/start", async (req, res) => {
    const job = await load(jobId(req));
    if (job.status !== "uploading") throw new HttpError(409, "This upload has already started.");
    for (const name of job.files) {
      const size = await stat(join(inboxOf(config, job.id), name)).then((s) => s.size, () => 0);
      if (!size) throw new HttpError(400, `${name} has not arrived.`);
    }
    await db.query("update upload_jobs set status = 'queued', updated_at = now() where id = $1", [job.id]);
    worker?.kick();
    res.json({ queued: true });
  });

  router.post("/:id/commit", async (req, res) => {
    const job = await load(jobId(req));
    if (job.status !== "review") throw new HttpError(409, "Only an upload waiting for review can be saved.");
    const saved = await commitJob(db, config, job);
    res.json({ ...toJob(await load(Number(job.id))), saved });
  });

  router.post("/:id/retry", async (req, res) => {
    const job = await load(jobId(req));
    if (job.status !== "failed") throw new HttpError(409, "Only a failed upload can be tried again.");
    await db.query("update upload_jobs set status = 'queued', error = '', updated_at = now() where id = $1", [job.id]);
    worker?.kick();
    res.json({ queued: true });
  });

  router.delete("/:id", async (req, res) => {
    const job = await load(jobId(req));
    if (job.status === "running") throw new HttpError(409, "This upload is being read; wait for it to finish.");
    await db.query("delete from upload_jobs where id = $1", [job.id]);
    await rm(inboxOf(config, job.id), { recursive: true, force: true });
    res.status(204).end();
  });

  return router;
}
