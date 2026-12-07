/* =====================================================================
   Question editing, through POST /api/admin/questions/:id/edit.

   Never a content tree from here: the API applies { path, value } edits to
   the content already stored, rebuilds the search text, and answers with the
   leaf list. Which fields are editable is the server's answer, not this file's.
   ===================================================================== */
import { sendFile, sendJson } from "./client";
import { assertUploadableFigure } from "./figures";
import type { Question, QuestionContent } from "./types";

export type LeafKind =
  | "text"
  | "caption"
  | "image"
  | "markscheme"
  | "code"
  | "guidance"
  | "solution"
  | "heading"
  | "option";

export type Leaf = {
  /** Where the value lives in `content`, e.g. ['parts',2,'content',0,'html']. */
  path: (string | number)[];
  /** "1(c)(ii) · body" — the part before the separator groups the field. */
  label: string;
  kind: LeafKind;
  value: string;
};

/** A place a figure may be added, as the server derived it. */
export type FigureContainer = { path: (string | number)[]; label: string };

export type EditResponse = {
  id: number;
  ref: string | null;
  moduleId?: number;
  leaves: Leaf[];
  figureContainers?: FigureContainer[];
  content?: QuestionContent;
  applied?: number;
  saved?: boolean;
  /** True when this module holds its own copy of the question. */
  edited?: boolean;
};

function edit(id: number, body: Record<string, unknown>): Promise<EditResponse> {
  return sendJson<EditResponse>("POST", `/api/admin/questions/${id}/edit`, body);
}

/** With a moduleId this describes that module's own copy, falling back to
    the bank's version when the module has not edited it yet. */
export function getQuestionLeaves(id: number, moduleId?: number | null) {
  return edit(id, moduleId != null ? { moduleId } : {});
}

export function saveQuestionEdits(
  id: number,
  edits: { path: (string | number)[]; value: string }[],
  moduleId?: number | null,
) {
  return edit(id, moduleId != null ? { edits, moduleId } : { edits });
}

/** Append an empty figure where the server offered one (figureContainers). */
export function addQuestionFigure(id: number, container: (string | number)[], moduleId?: number | null) {
  return edit(id, moduleId != null ? { addFigure: { container }, moduleId } : { addFigure: { container } });
}

/** Drop a module's edited copy, so it renders the paper's version again. */
export function resetQuestionOverride(moduleId: number, id: number) {
  return edit(id, { moduleId, reset: true });
}

/** Both video fields are written every time: the URL wins when both are set. */
export function setVideoSource(
  uid: string,
  { videoId = "", videoUrl = "" }: { videoId?: string; videoUrl?: string },
): Promise<Question> {
  return sendJson<Question>("PUT", "/api/admin/questions/video", { uid, videoId, videoUrl });
}

/** Answers the new figure's URL; the edit then points a leaf at it. */
export async function uploadQuestionFigure(questionId: number, file: File): Promise<string> {
  assertUploadableFigure(file);
  const query = new URLSearchParams({ name: file.name });
  const { url } = await sendFile<{ url: string }>(`/api/admin/figures/question/${questionId}?${query}`, file);
  return url;
}

/** Any YouTube URL shape, or a bare id. The column's check constraint
    accepts nothing but the 11-character id. */
export function extractYouTubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{11})/,
  );
  if (m) return m[1];
  return /^[\w-]{11}$/.test(url.trim()) ? url.trim() : null;
}
