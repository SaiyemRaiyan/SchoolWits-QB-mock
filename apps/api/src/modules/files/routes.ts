/**
 * GET /api/files/<path>   a file only worked solutions use (protect.ts)
 *
 * Sent to an admin, or to anyone when a question that uses it has its
 * worked solution shown. Otherwise 403, the same as the solution text.
 */
import { extname } from "node:path";

import { Router } from "express";

import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { isAdmin } from "../../http/auth.js";
import { HttpError, needDb } from "../../http/validate.js";
import { inside, protectedUrl } from "./protect.js";

const TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

// Folders and names as uploads write them: no dots-only segments, no odd characters.
const REL = /^question-images\/[a-z0-9-]+\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,150}$/;

export function fileRoutes(config: Config, db: Db | null): Router {
  const router = Router();
  router.use(needDb(db));

  router.get(/^\/(.+)$/, async (req, res) => {
    const rel = String((req.params as Record<string, string>)[0] ?? "");
    const type = TYPES[extname(rel).toLowerCase()];
    const path = REL.test(rel) && type ? inside(config.PRIVATE_FILES_DIR, rel) : null;
    if (!path) throw new HttpError(404, "No such file");

    const { rows } = await db!.query<{ uses: number; shown: boolean | null }>(
      `select count(*)::int as uses, bool_or(solution_visible) as shown
         from questions where strpos(content::text, $1) > 0`,
      [protectedUrl(config, rel)],
    );
    const { uses, shown } = rows[0]!;
    if (!uses) throw new HttpError(404, "No such file");
    if (!shown && !(await isAdmin(req, res, db!))) {
      res.set("Vary", "Cookie");
      throw new HttpError(403, "This worked solution is locked.");
    }

    res.set({
      "Content-Type": type,
      // The site is on schoolwits.com; helmet's default would block the image there.
      "Cross-Origin-Resource-Policy": "same-site",
      // An SVG opened on its own can run nothing.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      "Cache-Control": "private, max-age=300",
      Vary: "Cookie",
    });
    res.sendFile(path, (err) => {
      if (err && !res.headersSent) res.status(404).json({ error: "No such file" });
    });
  });

  return router;
}
