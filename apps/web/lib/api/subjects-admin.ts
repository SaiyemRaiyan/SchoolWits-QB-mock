/* =====================================================================
   The subject catalogue, for the admin Subjects page: which syllabus codes
   exist and under which qualification Browse lists them. Admin only.
   ===================================================================== */
import { getJson, sendJson } from "./client";
import { invalidateSyllabusCache } from "./syllabuses";

export type AdminSyllabus = {
  code: string;
  title: string;
  qualification: string;
  board: string;
  sortOrder: number;
  paperCount: number;
};

/** A code papers in the bank use that the catalogue does not list. */
export type MissingSyllabus = { code: string; subject: string; papers: number };

export type SyllabusInput = Omit<AdminSyllabus, "paperCount">;

export function getAdminSyllabuses(): Promise<{ syllabuses: AdminSyllabus[]; missing: MissingSyllabus[] }> {
  return getJson("/api/admin/syllabuses");
}

export async function addSyllabus(input: SyllabusInput): Promise<AdminSyllabus> {
  const saved = await sendJson<AdminSyllabus>("POST", "/api/admin/syllabuses", input);
  invalidateSyllabusCache();
  return saved;
}

export async function updateSyllabus({ code, ...fields }: SyllabusInput): Promise<AdminSyllabus> {
  const saved = await sendJson<AdminSyllabus>("PUT", `/api/admin/syllabuses/${encodeURIComponent(code)}`, fields);
  invalidateSyllabusCache();
  return saved;
}

export async function deleteSyllabus(code: string): Promise<void> {
  await sendJson("DELETE", `/api/admin/syllabuses/${encodeURIComponent(code)}`);
  invalidateSyllabusCache();
}
