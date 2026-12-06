import { getJson } from "./client";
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
