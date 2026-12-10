/* =====================================================================
   The shape of a paper the server has read (the upload queue's review),
   and deleting a paper. Uploading itself is in uploads.ts.
   ===================================================================== */
import { sendJson } from "./client";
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

/** Its questions, figure records and module links go with it. */
export async function deletePaper(paperKey: string) {
  await sendJson("DELETE", `/api/admin/papers/${encodeURIComponent(paperKey)}`);
}
