/* =====================================================================
   Uploading a paper: figures to the API's files folder, then the .tex to
   POST /api/admin/papers/parse.

   Nothing is parsed in the browser: the parser runs on the server so there
   is only one copy of it. Saving parses again rather than posting back the
   preview, so the database can only ever hold parser output.
   ===================================================================== */
import { sendFile, sendJson } from "./client";
import { assertUploadableFigure } from "./figures";
import type { QuestionContent } from "./types";

export type ParsedPaper = {
  paperId: string;
  subjectCode: string;
  paper: string;
  variant: string;
  session: string;
  year: string | number;
};

export type ParsedQuestion = QuestionContent & {
  number: number;
  topics: string[];
  marks: number;
};

export type ParseWarning = { code: string; message: string };

export type ParseResult = {
  paper: ParsedPaper | null;
  questions: ParsedQuestion[];
  warnings: ParseWarning[];
  /** The PDF the figures are clipped from, when the .tex names one. */
  sourcePdf?: string;
  questionCount?: number;
};

export type ParseRequest = {
  qpTex: string;
  qaTex?: string | null;
  images?: Record<string, string>;
  subject?: string;
  commit?: boolean;
};

/** The admin's login cookie goes along; the API refuses anyone else. */
export function parsePaper(body: ParseRequest): Promise<ParseResult> {
  return sendJson<ParseResult>("POST", "/api/admin/papers/parse", body);
}

/** Each figure is its own request, so a refusal names the file. Returns name -> URL. */
export async function uploadFigures(
  paperId: string,
  files: Record<string, File>,
  names: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<Record<string, string>> {
  // Checked up front: failing on figure 7 of 9 leaves the admin guessing which.
  names.forEach((name) => assertUploadableFigure(files[name]));

  const urls: Record<string, string> = {};
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    onProgress?.(i + 1, names.length);
    const query = new URLSearchParams({ paperId, name });
    const { url } = await sendFile<{ url: string }>(`/api/admin/figures/paper?${query}`, files[name]);
    urls[name] = url;
  }
  return urls;
}

/** Its questions, figure records and module links go with it. */
export async function deletePaper(paperKey: string) {
  await sendJson("DELETE", `/api/admin/papers/${encodeURIComponent(paperKey)}`);
}
