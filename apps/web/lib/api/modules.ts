import { getJson, sendJson } from "./client";
import type { Module, ModuleQuestion } from "./types";

export function getAllModules(): Promise<Module[]> {
  return getJson<Module[]>("/api/modules");
}

/** null when there is no such module. */
export async function getModule(id: number | string): Promise<Module | null> {
  try {
    return await getJson<Module>(`/api/modules/${encodeURIComponent(String(id))}`);
  } catch (err) {
    if (err instanceof Error && err.message === "No such module") return null;
    throw err;
  }
}

/**
 * A module's questions, in module order, with its own edited copies applied:
 * the API puts `content_override` into `.content`, so nothing above this file
 * needs to know overrides exist.
 */
export function getModuleQuestions(moduleId: number | string): Promise<ModuleQuestion[]> {
  return getJson<ModuleQuestion[]>(`/api/modules/${encodeURIComponent(String(moduleId))}/questions`);
}

/* Purchases are a local-only mock until a real payment provider is wired in. */
export function isPurchased(moduleId: number): boolean {
  try {
    return localStorage.getItem(`sw_purchase_${moduleId}`) === "1";
  } catch {
    return false;
  }
}

export function markPurchased(moduleId: number) {
  try {
    localStorage.setItem(`sw_purchase_${moduleId}`, "1");
  } catch {
    // A blocked localStorage just means the unlock does not persist.
  }
}

export type SaveModuleInput = {
  id?: number | null;
  title: string;
  subject: string;
  topics: string[];
  description: string;
  premium: boolean;
  price: number;
  currency?: string;
  questionUids: string[];
};

/**
 * Creates the module (no id) or updates it, linking its questions in this
 * order. The API refuses the save if any question cannot be found, rather than
 * dropping it and the edits made for it. Answers the module's id.
 */
export async function saveModule(mod: SaveModuleInput): Promise<number> {
  const { id } = await sendJson<{ id: number }>("PUT", "/api/admin/modules", {
    ...mod,
    id: mod.id || null,
    price: Number(mod.price) || 0,
  });
  return id;
}

/** Links one question without disturbing the rest, so an edited copy can hang off it. */
export async function addModuleQuestion(moduleId: number, questionPk: number, sortOrder: number) {
  await sendJson("POST", `/api/admin/modules/${moduleId}/questions`, { questionPk, sortOrder: sortOrder || 0 });
}

export async function deleteModule(id: number) {
  await sendJson("DELETE", `/api/admin/modules/${Number(id)}`);
}
