/* =====================================================================
   Locked content: worked solutions and videos are paid and start hidden.
   Admin only; the API removes a hidden one from every public answer.
   ===================================================================== */
import { getJson, sendJson } from "./client";

export type LockPaper = {
  paperKey: string;
  subject: string;
  subjectCode: string;
  paper: string;
  variant: string;
  session: string;
  year: string;
  label: string;
  questions: number;
  solutions: number;
  solutionsShown: number;
  videos: number;
  videosShown: number;
};

export type LockQuestion = {
  number: number;
  marks: number;
  topics: string[];
  hasSolution: boolean;
  solutionVisible: boolean;
  hasVideo: boolean;
  videoVisible: boolean;
};

export function getLockPapers(): Promise<LockPaper[]> {
  return getJson<LockPaper[]>("/api/admin/locks/papers");
}

export function getLockQuestions(paperKey: string): Promise<LockQuestion[]> {
  return getJson<LockQuestion[]>("/api/admin/locks/questions", { paperKey });
}

/** Show (true) or hide (false). Without `numbers`, the whole paper. */
export function setLocks(input: {
  paperKey: string;
  numbers?: number[];
  solution?: boolean;
  video?: boolean;
}): Promise<{ updated: number }> {
  return sendJson("PUT", "/api/admin/locks", input);
}
