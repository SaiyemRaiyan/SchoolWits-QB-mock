/* =====================================================================
   The paper list: small, read-mostly, and wanted by several independent
   things on one page load. Cached for the lifetime of the page; a reload
   refetches.

   The cache holds the *promise*, not the resolved array, so two components
   mounting in the same tick share one request.
   ===================================================================== */
import { getJson } from "./client";
import type { Paper } from "./types";

let paperCache: Promise<Paper[]> | null = null;

export function getAllPapers(): Promise<Paper[]> {
  if (paperCache) return paperCache;
  paperCache = getJson<Paper[]>("/api/papers");
  paperCache.catch(() => {
    paperCache = null; // never cache a failure
  });
  return paperCache;
}

/** Dropped by invalidateReferenceData() after any write to papers. */
export function invalidatePaperCache() {
  paperCache = null;
}
