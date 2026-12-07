/* =====================================================================
   Figure uploads: the rules the API enforces (apps/api/src/modules/admin/figures.ts),
   checked here first so a too-large photo fails with a sentence before it
   is sent. The API is the boundary, not this file.
   ===================================================================== */
export const MAX_FIGURE_BYTES = 5 * 1024 * 1024;

export const FIGURE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
] as const;

/** The `accept` attribute for a file input, from the same list. */
export const FIGURE_ACCEPT = FIGURE_TYPES.join(",");

/** Throws with something worth reading, or returns. */
export function assertUploadableFigure(file: File): void {
  if (!FIGURE_TYPES.includes(file.type as (typeof FIGURE_TYPES)[number])) {
    throw new Error(`${file.name}: choose a PNG, JPG, GIF, WEBP or SVG.`);
  }
  if (file.size > MAX_FIGURE_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    throw new Error(`${file.name} is ${mb} MB. The limit is 5 MB.`);
  }
}
