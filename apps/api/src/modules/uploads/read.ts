/**
 * Reading one upload folder into a paper, on the server:
 *
 *   1. pick the files: the questions .tex, the answers .tex, the paper PDF
 *   2. parse once, for the paper id and the figure rectangles
 *   3. cut each figure out of the PDF (PNG) and draw each TikZ diagram (SVG)
 *      into FILES_DIR/question-images/<paper>/
 *   4. parse again with those files, which puts their URLs into the content
 *
 * A figure or diagram that fails is a warning, never a failed upload: the
 * diagram shows as the red "not drawn yet" box and the admin sees why.
 */
import { access, mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

import { extractPaper, findDiagrams, type ExtractedPaper } from "@schoolwits/parser";

import type { Config } from "../../config.js";
import { slug } from "../admin/figures.js";
import { cutClip, diagramPreamble, drawDiagram, eachLimit, type Clip } from "./tools.js";

type Warning = { code: string; message: string };

export type ReadUpload = { parsed: ExtractedPaper; images: Record<string, string>; warnings: Warning[] };

/** Which file is which, by name: Cambridge's _qp_ / _qa_ / _ms_ convention. */
export function pickFiles(files: string[]) {
  const tex = files.filter((f) => /\.tex$/i.test(f));
  const isAnswers = (f: string) => /(^|[_\s-])(qa|ms|answers?|marks?)([_\s.-]|$)/i.test(f);
  const answers = tex.filter(isAnswers);
  const questions = tex.filter((f) => !isAnswers(f));
  const pdfs = files.filter((f) => /\.pdf$/i.test(f));
  const prefer = (list: string[], re: RegExp) => list.find((f) => re.test(f)) ?? list[0];
  return {
    questions: prefer(questions, /_qp_/i),
    answers: prefer(answers, /_qa_/i),
    pdf: prefer(pdfs, /_qp_/i),
  };
}

/** Every figure the parser says is a region of the PDF, once each. */
function collectClips(paper: ExtractedPaper): { file: string; clip: Clip }[] {
  const found = new Map<string, Clip>();
  type Blocks = { type: string; file?: string; clip?: Clip }[] | undefined;
  type Parts = { content?: Blocks; subparts?: Parts }[] | undefined;
  const visit = (blocks: Blocks) => {
    for (const b of blocks ?? []) if (b.type === "figure" && b.clip && b.file) found.set(b.file, b.clip);
  };
  const visitParts = (parts: Parts) => {
    for (const p of parts ?? []) {
      visit(p.content);
      visitParts(p.subparts);
    }
  };
  for (const q of paper.questions as unknown as { stem?: Blocks; parts?: Parts }[]) {
    visit(q.stem);
    visitParts(q.parts);
  }
  return [...found].map(([file, clip]) => ({ file, clip }));
}

const exists = (path: string) => access(path).then(() => true, () => false);

export async function readUpload(
  config: Config,
  dir: string,
  files: string[],
  onStep: (step: string) => Promise<void> = async () => {},
): Promise<ReadUpload> {
  const picked = pickFiles(files);
  if (!picked.questions) throw new Error("No questions .tex in this folder.");
  const questions = await readFile(join(dir, picked.questions), "utf8");
  const answers = picked.answers ? await readFile(join(dir, picked.answers), "utf8") : undefined;
  const warnings: Warning[] = [];
  if (!picked.answers) warnings.push({ code: "no-answers", message: "No answers .tex in this folder: mark schemes are empty." });

  await onStep("Reading the .tex");
  const first = extractPaper({ questions, answers });
  if (!first.paper) {
    throw new Error("No \\examq{...} headers found, or the paper id could not be read.");
  }

  const folder = slug(first.paper.paperId);
  const root = resolve(config.FILES_DIR, "question-images", folder);
  const base = `${config.FILES_BASE_URL.replace(/\/+$/, "")}/question-images/${folder}`;
  const images: Record<string, string> = {};
  await mkdir(root, { recursive: true });

  // Figures cut from the PDF.
  const clips = collectClips(first);
  if (clips.length && !picked.pdf) {
    warnings.push({
      code: "missing-image",
      message: `${clips.length} figure${clips.length === 1 ? "" : "s"} come from the question paper PDF, and there is no PDF in this folder.`,
    });
  } else if (clips.length) {
    const pdf = join(dir, picked.pdf!);
    for (let i = 0; i < clips.length; i++) {
      await onStep(`Cutting figures ${i + 1}/${clips.length}`);
      const { file, clip } = clips[i]!;
      try {
        await cutClip(pdf, clip, join(root, file));
        images[file] = `${base}/${file}`;
      } catch (err) {
        warnings.push({ code: "missing-image", message: `${file}: ${(err as Error).message}` });
      }
    }
  }

  // TikZ diagrams, each with its own file's preamble. A file already drawn
  // for this paper (an earlier upload of it) is reused.
  const diagrams = [
    ...findDiagrams(questions).map((d) => ({ ...d, preamble: diagramPreamble(questions) })),
    ...(answers ? findDiagrams(answers).map((d) => ({ ...d, preamble: diagramPreamble(answers) })) : []),
  ];
  let done = 0;
  await eachLimit(diagrams, 2, async (d) => {
    const out = join(root, d.file);
    try {
      if (!(await exists(out))) await drawDiagram(config.TECTONIC_BIN, d.preamble, d.source, out);
      images[d.file] = `${base}/${d.file}`;
    } catch (err) {
      warnings.push({ code: "diagram-failed", message: `A TikZ diagram could not be drawn: ${(err as Error).message}` });
    }
    await onStep(`Drawing diagrams ${++done}/${diagrams.length}`);
  });

  await onStep("Reading the .tex with figures");
  const parsed = extractPaper({ questions, answers, images });
  return { parsed, images, warnings: [...parsed.warnings, ...warnings] };
}
