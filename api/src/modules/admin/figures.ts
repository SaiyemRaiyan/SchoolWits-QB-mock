/**
 * POST /api/admin/figures/paper?paperId=&name=      a figure an upload's .tex names
 * POST /api/admin/figures/question/:id?name=        a figure added while editing a question
 *
 * The body is the image itself (Content-Type image/...), at most 5 MB. The
 * server picks where it goes; the browser only names the file. Answers
 * { url }, the address nginx serves it at.
 *
 * Files go to FILES_DIR/question-images/..., the same layout the copy from
 * Supabase used, so old and new figures sit side by side.
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import express, { Router, type Request } from "express";

import type { Config } from "../../config.js";
import { HttpError } from "../../http/validate.js";

export const MAX_FIGURE_BYTES = 5 * 1024 * 1024;

/** Image type -> the extensions a file of that type may have. */
const TYPES: Record<string, string[]> = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/gif": ["gif"],
  "image/webp": ["webp"],
  "image/svg+xml": ["svg"],
};

/** Lower case, plain characters only, the way the old uploads named things. */
export function slug(s: string): string {
  return s
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .toLowerCase();
}

/** A file name safe on disk and in a URL, with an extension matching its type. */
function fileName(req: Request): string {
  const raw = typeof req.query.name === "string" ? req.query.name : "";
  const name = raw.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^[.-]+/, "");
  if (!name || name.length > 120) throw new HttpError(400, "Give the file a name (name=...)");
  const type = (req.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  const allowed = TYPES[type];
  if (!allowed) throw new HttpError(415, `${raw}: choose a PNG, JPG, GIF, WEBP or SVG.`);
  const ext = name.split(".").pop()!.toLowerCase();
  if (!allowed.includes(ext)) throw new HttpError(400, `${raw}: the name must end in .${allowed[0]} for this type.`);
  return name;
}

export function figureRoutes(config: Config): Router {
  const router = Router();
  const root = resolve(config.FILES_DIR);
  const base = config.FILES_BASE_URL.replace(/\/+$/, "");
  const body = express.raw({ type: Object.keys(TYPES), limit: MAX_FIGURE_BYTES });

  async function save(rel: string, data: unknown): Promise<string> {
    if (!Buffer.isBuffer(data) || data.length === 0) throw new HttpError(400, "The body must be the image.");
    const target = join(root, "question-images", rel);
    if (!target.startsWith(`${root}/`)) throw new HttpError(400, "Bad file path");
    await mkdir(dirname(target), { recursive: true });
    await writeFile(`${target}.part`, data, { mode: 0o644 });
    await rename(`${target}.part`, target);
    return `${base}/question-images/${rel}`;
  }

  router.post("/paper", body, async (req, res) => {
    const paperId = typeof req.query.paperId === "string" ? slug(req.query.paperId) : "";
    if (!paperId || paperId.length > 80) throw new HttpError(400, "paperId is needed");
    // Same name, same place: uploading a paper again replaces its figures.
    res.status(201).json({ url: await save(`${paperId}/${fileName(req)}`, req.body) });
  });

  router.post("/question/:id", body, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "The question id must be a positive whole number");
    // A new name every time: an edit never changes a figure another copy still shows.
    res.status(201).json({ url: await save(`question-edits/${id}/${Date.now()}-${fileName(req)}`, req.body) });
  });

  return router;
}
