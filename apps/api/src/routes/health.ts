/**
 * GET /api/health      the process is up
 * GET /api/health/db   the database answers
 *
 * Neither needs a login. The database check never sends the error text to the
 * caller: it can name hosts and users.
 */
import { Router } from "express";

import type { Db } from "../db.js";

export function healthRoutes(db: Db | null): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
  });

  router.get("/db", async (_req, res) => {
    if (!db) {
      res.status(503).json({ ok: false, error: "DATABASE_URL is not set" });
      return;
    }
    const started = performance.now();
    try {
      const { rows } = await db.query<{ database: string; version: string }>(
        "select current_database() as database, current_setting('server_version') as version",
      );
      res.json({ ok: true, ...rows[0], ms: Math.round(performance.now() - started) });
    } catch (err) {
      console.error("Database check failed:", err);
      res.status(503).json({ ok: false, error: "database unreachable" });
    }
  });

  return router;
}
