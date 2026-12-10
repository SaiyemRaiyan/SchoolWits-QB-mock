/* =====================================================================
   The upload queue. A paper folder (questions .tex, answers .tex, the paper
   PDF) goes to the server, which reads it on its own: figures cut from the
   PDF, TikZ diagrams drawn, checked, then saved or left for review. The
   files are deleted on the server once the paper is saved or discarded.
   ===================================================================== */
import { getJson, sendBytes, sendJson } from "./client";
import type { ParseResult, ParseWarning } from "./parse-paper";

export type UploadStatus = "uploading" | "queued" | "running" | "review" | "done" | "skipped" | "failed" | "discarded";

export type UploadJob = {
  id: number;
  folder: string;
  mode: "auto" | "review";
  replace: boolean;
  subject: string;
  status: UploadStatus;
  step: string;
  files: string[];
  paperKey: string;
  label: string;
  questionCount: number;
  warnings: ParseWarning[];
  error: string;
  createdAt: number;
  updatedAt: number;
  /** The read paper; only while the job waits for review. */
  result?: ParseResult | null;
};

// nginx takes at most 1 MB a request; pieces stay well under.
const PIECE = 768 * 1024;

export function getUploads(): Promise<UploadJob[]> {
  return getJson<UploadJob[]>("/api/admin/uploads");
}

export function getUpload(id: number): Promise<UploadJob> {
  return getJson<UploadJob>(`/api/admin/uploads/${id}`);
}

/**
 * One folder to the server: make the job, send each file in pieces, queue it.
 * `onProgress` gets bytes sent and the total.
 */
export async function uploadFolder(
  input: { folder: string; files: File[]; mode: "auto" | "review"; replace?: boolean; subject?: string },
  onProgress: (sent: number, total: number) => void = () => {},
): Promise<UploadJob> {
  const job = await sendJson<UploadJob>("POST", "/api/admin/uploads", {
    folder: input.folder,
    files: input.files.map((f) => f.name),
    mode: input.mode,
    replace: input.replace ?? false,
    subject: input.subject ?? "",
  });
  const total = input.files.reduce((n, f) => n + f.size, 0);
  let sent = 0;
  try {
    for (let i = 0; i < input.files.length; i++) {
      const file = input.files[i];
      for (let offset = 0; offset < file.size; offset += PIECE) {
        const piece = file.slice(offset, offset + PIECE);
        await sendBytes(`/api/admin/uploads/${job.id}/files/${i}?offset=${offset}`, piece);
        sent += piece.size;
        onProgress(sent, total);
      }
    }
    await sendJson("POST", `/api/admin/uploads/${job.id}/start`);
  } catch (err) {
    // A half-sent folder is no use to anyone.
    await deleteUpload(job.id).catch(() => {});
    throw err;
  }
  return job;
}

export function commitUpload(id: number): Promise<UploadJob> {
  return sendJson<UploadJob>("POST", `/api/admin/uploads/${id}/commit`);
}

export function retryUpload(id: number): Promise<{ queued: boolean }> {
  return sendJson("POST", `/api/admin/uploads/${id}/retry`);
}

export function deleteUpload(id: number): Promise<void> {
  return sendJson<void>("DELETE", `/api/admin/uploads/${id}`);
}
