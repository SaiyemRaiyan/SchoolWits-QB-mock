/**
 * Worked solutions are paid, and so are the diagrams inside them.
 *
 * Every file starts in FILES_DIR, which nginx serves to anyone with the
 * link. A file used only by worked solutions is moved to PRIVATE_FILES_DIR,
 * which nothing serves directly, and its address in the content becomes
 * /api/files/<path>: that route (routes.ts) sends it only to an admin, or
 * when a question that uses it has its solution shown.
 *
 * A file the question or mark scheme also uses stays public: students see
 * those parts for free.
 */
import { copyFile, mkdir, rename, rm, stat } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";

import type { Config } from "../../config.js";

const URL_IN_TEXT = /https?:\/\/[^\s"'<>\\)]+/g;

function urlsIn(value: unknown): Set<string> {
  return new Set(JSON.stringify(value ?? null).match(URL_IN_TEXT) ?? []);
}

/** Splits a question's content into its worked solution and the rest. */
function split(content: unknown): { solution: unknown; rest: unknown } {
  if (!content || typeof content !== "object") return { solution: null, rest: content };
  const c = content as { answer?: Record<string, unknown> | null };
  if (!c.answer) return { solution: null, rest: content };
  const { workedSolution, ...answer } = c.answer;
  return { solution: workedSolution ?? null, rest: { ...c, answer } };
}

/** The public file URLs only worked solutions use, across one paper's questions. */
export function solutionOnlyUrls(contents: unknown[], filesBase: string): string[] {
  const inSolutions = new Set<string>();
  const elsewhere = new Set<string>();
  for (const content of contents) {
    const { solution, rest } = split(content);
    for (const u of urlsIn(solution)) inSolutions.add(u);
    for (const u of urlsIn(rest)) elsewhere.add(u);
  }
  return [...inSolutions].filter((u) => u.startsWith(filesBase) && !elsewhere.has(u));
}

export const protectedUrl = (config: Config, rel: string) =>
  `${config.PUBLIC_URL.replace(/\/+$/, "")}/api/files/${rel}`;

/** A path inside `root`, or null when `rel` would step outside it. */
export function inside(root: string, rel: string): string | null {
  const base = resolve(root);
  const full = resolve(base, rel);
  return full.startsWith(base + sep) ? full : null;
}

const exists = (p: string) => stat(p).then(() => true, () => false);

/** Moves one file from the public folder to the private one. */
async function moveToPrivate(config: Config, rel: string): Promise<boolean> {
  const from = inside(config.FILES_DIR, rel);
  const to = inside(config.PRIVATE_FILES_DIR, rel);
  if (!from || !to) return false;
  if (!(await exists(from))) return exists(to); // moved by an earlier save
  await mkdir(dirname(to), { recursive: true });
  try {
    await rename(from, to);
  } catch {
    // Another disk: copy, then remove the public copy.
    await copyFile(from, to);
    await rm(from, { force: true });
  }
  return true;
}

/**
 * Moves the paper's solution-only files out of public reach and returns
 * the contents with their new addresses. Run before saving.
 */
export async function protectSolutionFiles<T>(
  config: Config,
  contents: T[],
): Promise<{ contents: T[]; moved: number; swaps: Map<string, string> }> {
  const filesBase = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/`;
  const swaps = new Map<string, string>();
  for (const url of solutionOnlyUrls(contents, filesBase)) {
    const rel = url.slice(filesBase.length);
    if (await moveToPrivate(config, rel)) swaps.set(url, protectedUrl(config, rel));
  }
  if (!swaps.size) return { contents, moved: 0, swaps };
  const swap = (c: T): T => {
    let text = JSON.stringify(c);
    for (const [from, to] of swaps) text = text.split(from).join(to);
    return JSON.parse(text) as T;
  };
  return { contents: contents.map(swap), moved: swaps.size, swaps };
}
