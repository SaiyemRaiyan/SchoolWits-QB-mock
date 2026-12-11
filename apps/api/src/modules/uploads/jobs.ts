/**
 * The upload queue: one row per paper folder (migration 0004), and the worker
 * that reads them one at a time inside the API process.
 *
 * Bulk uploads (`auto`) are saved as soon as they are read, unless the paper
 * is already in the bank (skipped, when replacing was not asked) or the
 * reader raised a serious warning (left for review). Single uploads
 * (`review`) always wait for an admin. Saving from review parses the files
 * again with the figures already made, so the bank only ever holds parser
 * output. The folder's files are deleted once the job is finished.
 */
import { protectSolutionFiles } from "../files/protect.js";
import { readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";

import { extractPaper, isSerious } from "@schoolwits/parser";

import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { pickFiles, readUpload } from "./read.js";
import { existingPaper, paperLabel, savePaper } from "./save.js";

export type JobRow = {
  id: string;
  folder: string;
  mode: "auto" | "review";
  replace_existing: boolean;
  subject: string;
  status: string;
  step: string;
  files: string[];
  paper_key: string;
  label: string;
  question_count: number;
  warnings: { code: string; message: string }[];
  images: Record<string, string>;
  result: unknown;
  error: string;
  created_at: Date;
  updated_at: Date;
};

/** The columns a list needs: everything but the parsed paper. */
export const LIST_COLUMNS =
  "id, folder, mode, replace_existing, subject, status, step, files, paper_key, label, question_count, warnings, error, created_at, updated_at";

export function toJob(row: Partial<JobRow>) {
  return {
    id: Number(row.id),
    folder: row.folder,
    mode: row.mode,
    replace: row.replace_existing,
    subject: row.subject,
    status: row.status,
    step: row.step,
    files: row.files,
    paperKey: row.paper_key,
    label: row.label,
    questionCount: row.question_count,
    warnings: row.warnings,
    error: row.error,
    createdAt: row.created_at?.getTime(),
    updatedAt: row.updated_at?.getTime(),
    ...(row.result !== undefined ? { result: row.result } : {}),
  };
}

export function inboxOf(config: Config, id: number | string): string {
  return join(resolve(config.INBOX_DIR), String(id));
}

async function update(db: Db, id: string, fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  await db.query(
    `update upload_jobs set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`,
    [id, ...keys.map((k) => (k === "warnings" || k === "images" || k === "result") && fields[k] !== null ? JSON.stringify(fields[k]) : fields[k])],
  );
}

/** The parsed paper with its solution-only files moved out of public reach. */
async function withProtectedFiles<P extends { questions: unknown[] }>(config: Config, parsed: P): Promise<P> {
  const { contents } = await protectSolutionFiles(config, parsed.questions);
  return { ...parsed, questions: contents };
}

/** Reads one claimed job to the end: done, skipped, review or failed. */
export async function runJob(db: Db, config: Config, job: JobRow): Promise<void> {
  const dir = inboxOf(config, job.id);
  const filesBase = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/`;
  try {
    const read = await readUpload(config, dir, job.files, (step) => update(db, job.id, { step }));
    const meta = read.parsed.paper!;
    const common = {
      label: paperLabel(meta),
      question_count: read.parsed.questions.length,
      warnings: read.warnings,
      images: read.images,
      step: "",
    };
    const existing = await existingPaper(db, meta);
    const serious = read.warnings.some((w) => isSerious(w as Parameters<typeof isSerious>[0]));

    if (job.mode === "auto" && existing && !job.replace_existing) {
      await update(db, job.id, { ...common, paper_key: existing, status: "skipped", result: null });
      await rm(dir, { recursive: true, force: true });
    } else if (job.mode === "auto" && !serious) {
      const saved = await savePaper(db, await withProtectedFiles(config, read.parsed), { subject: job.subject, images: read.images, filesBase });
      await update(db, job.id, { ...common, paper_key: saved.paperKey, warnings: [...read.warnings, ...saved.warnings.slice(read.parsed.warnings.length)], status: "done", result: null });
      await rm(dir, { recursive: true, force: true });
    } else {
      await update(db, job.id, { ...common, paper_key: existing ?? "", status: "review", result: read.parsed });
    }
  } catch (err) {
    await update(db, job.id, { status: "failed", step: "", error: (err as Error).message || "Could not read this folder." });
  }
}

/** Saves a job left for review, from its files, with the figures it already has. */
export async function commitJob(db: Db, config: Config, job: JobRow) {
  const dir = inboxOf(config, job.id);
  const picked = pickFiles(job.files);
  const questions = await readFile(join(dir, picked.questions!), "utf8");
  const answers = picked.answers ? await readFile(join(dir, picked.answers), "utf8") : undefined;
  const parsed = extractPaper({ questions, answers, images: job.images });
  if (!parsed.paper) throw new Error("The paper id could not be read.");
  const filesBase = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/`;
  const saved = await savePaper(db, await withProtectedFiles(config, parsed), { subject: job.subject, images: job.images, filesBase });
  await update(db, job.id, { status: "done", paper_key: saved.paperKey, question_count: saved.questionCount, result: null });
  await rm(dir, { recursive: true, force: true });
  return saved;
}

/** Takes the oldest queued job, so two workers could never read the same one. */
async function claim(db: Db): Promise<JobRow | null> {
  const { rows } = await db.query<JobRow>(
    `update upload_jobs set status = 'running', step = 'Starting', error = '', updated_at = now()
      where id = (select id from upload_jobs where status = 'queued' order by id for update skip locked limit 1)
      returning *`,
  );
  return rows[0] ?? null;
}

export type Worker = { kick: () => void; stop: () => void };

/**
 * Polls every few seconds and reads queued jobs one by one; `kick` starts at
 * once. A job left `running` by a restart goes back in the queue. Folders
 * whose upload was abandoned are cleared after a day.
 */
export function startWorker(db: Db, config: Config): Worker {
  let busy = false;
  let stopped = false;

  const drain = async () => {
    if (busy || stopped) return;
    busy = true;
    try {
      for (let job = await claim(db); job && !stopped; job = await claim(db)) await runJob(db, config, job);
    } catch (err) {
      console.error("Upload worker:", (err as Error).message);
    } finally {
      busy = false;
    }
  };

  const sweep = async () => {
    const { rows } = await db.query<{ id: string }>(
      `delete from upload_jobs where status = 'uploading' and updated_at < now() - interval '1 day' returning id`,
    );
    for (const r of rows) await rm(inboxOf(config, r.id), { recursive: true, force: true });
  };

  void db
    .query(`update upload_jobs set status = 'queued', step = '' where status = 'running'`)
    .then(sweep)
    .then(drain)
    .catch((err: Error) => console.error("Upload worker:", err.message));
  const poll = setInterval(() => void drain(), 5_000);
  const daily = setInterval(() => void sweep().catch(() => {}), 6 * 3600_000);
  poll.unref();
  daily.unref();

  return {
    kick: () => void drain(),
    stop: () => {
      stopped = true;
      clearInterval(poll);
      clearInterval(daily);
    },
  };
}
