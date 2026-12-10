/**
 * The programs an upload is read with:
 *
 *   poppler   pdfinfo for page sizes, pdftocairo to cut a figure out of the
 *             question paper PDF (PNG) and to turn a drawn diagram into SVG
 *   Tectonic  compiles one TikZ diagram, with its file's own preamble, to PDF
 *
 * Arguments go straight to the program (execFile, no shell), so a file name
 * can never become a command.
 */
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export type Clip = { page: number; left: number; bottom: number; right: number; top: number };

// ~288 dpi, as the browser cut them: sharp on a retina screen.
const DPI = 288;
const MAX_PIXELS = 16_000_000;

/** Page width and height in PDF points, and its rotation. */
async function pageSize(pdf: string, page: number) {
  const { stdout } = await run("pdfinfo", ["-f", String(page), "-l", String(page), pdf], { timeout: 30_000 });
  const size = new RegExp(`Page\\s+${page} size:\\s*([\\d.]+) x ([\\d.]+)`).exec(stdout);
  const rot = new RegExp(`Page\\s+${page} rot:\\s*(\\d+)`).exec(stdout);
  const pages = /Pages:\s*(\d+)/.exec(stdout);
  if (!size) {
    throw new Error(`A figure is on page ${page}, but the PDF has ${pages?.[1] ?? "fewer"} pages. Is it the right paper?`);
  }
  return { width: Number(size[1]), height: Number(size[2]), rotation: Number(rot?.[1] ?? 0) };
}

/** Cuts one figure rectangle out of the PDF into `out` (a .png path). */
export async function cutClip(pdf: string, clip: Clip, out: string): Promise<void> {
  const { width, height, rotation } = await pageSize(pdf, clip.page);
  if (rotation % 360 !== 0) throw new Error(`Page ${clip.page} of the PDF is rotated, so figures cannot be cut from it.`);
  const w = width - clip.left - clip.right;
  const h = height - clip.top - clip.bottom;
  if (w <= 0 || h <= 0) {
    throw new Error(`The figure on page ${clip.page} has an empty trim rectangle (${clip.left} ${clip.bottom} ${clip.right} ${clip.top}).`);
  }
  let dpi = DPI;
  while (dpi > 72 && (w * dpi / 72) * (h * dpi / 72) > MAX_PIXELS) dpi /= 2;
  const k = dpi / 72;
  // The crop box is in pixels at that resolution, measured from the top left.
  await run(
    "pdftocairo",
    [
      "-png", "-singlefile",
      "-f", String(clip.page), "-l", String(clip.page),
      "-r", String(dpi),
      "-x", String(Math.round(clip.left * k)), "-y", String(Math.round(clip.top * k)),
      "-W", String(Math.round(w * k)), "-H", String(Math.round(h * k)),
      pdf, out.replace(/\.png$/, ""),
    ],
    { timeout: 60_000 },
  );
}

/**
 * The file's preamble, on the standalone class so the page is the drawing.
 * Page layout and pdfTeX-only packages are dropped: Tectonic runs XeTeX, and
 * a cropped page has no margins or headers.
 */
export function diagramPreamble(tex: string): string {
  const start = tex.indexOf("\\begin{document}");
  let pre = start === -1 ? "" : tex.slice(0, start);
  pre = pre.replace(/\\documentclass(\[[^\]]*\])?\{[^}]*\}/, "");
  pre = pre.replace(/\\usepackage(\[[^\]]*\])?\{(geometry|fancyhdr|microtype)\}/g, "");
  pre = pre.replace(/\\(pagestyle|thispagestyle)\{[^}]*\}/g, "");
  pre = pre.replace(/\\geometry\{[^}]*\}/g, "");
  pre = pre.replace(/\\DisableLigatures\{[^}]*\}/g, "");
  return `\\documentclass[border=2pt]{standalone}\n${pre}`;
}

/** Draws one diagram into `out` (an .svg path). Throws with the LaTeX error. */
export async function drawDiagram(tectonic: string, preamble: string, source: string, out: string): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "sw-diagram-"));
  try {
    const tex = join(dir, "d.tex");
    await writeFile(tex, `${preamble}\n\\begin{document}\n${source}\n\\end{document}\n`);
    try {
      // The first run on a machine downloads packages; later ones are ~2 s.
      await run(tectonic, ["--chatter", "minimal", "--outdir", dir, tex], { timeout: 300_000, maxBuffer: 1 << 24 });
    } catch (err) {
      const e = err as { stderr?: string; stdout?: string; message: string };
      const text = `${e.stderr ?? ""}\n${e.stdout ?? ""}`;
      const at = text.search(/^error|^!/m);
      const first = (at === -1 ? text : text.slice(at)).trim().split("\n").slice(0, 3).join(" ");
      throw new Error(first || e.message);
    }
    await mkdir(join(out, ".."), { recursive: true });
    await run("pdftocairo", ["-svg", join(dir, "d.pdf"), out], { timeout: 60_000 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Runs `work` over `items`, `limit` at a time. */
export async function eachLimit<T>(items: T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await work(items[next++]!);
  });
  await Promise.all(lanes);
}
