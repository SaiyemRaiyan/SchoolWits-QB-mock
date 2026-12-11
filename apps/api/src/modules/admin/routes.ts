/**
 * /api/admin/*: everything that changes the question bank. Admins only:
 * requireAdmin runs before anything else, including reading the body.
 *
 *   /figures    upload figures to disk               (figures.ts)
 *   /papers     parse and save a paper, delete one   (papers.ts)
 *   /questions  edit a question, set its video       (questions.ts)
 *   /modules    save, link a question, delete        (modules.ts)
 *   /locks      show or hide solutions and videos    (locks.ts)
 *   /syllabuses the subject catalogue                (syllabuses.ts)
 *   /uploads    the upload queue                     (../uploads/routes.ts)
 */
import express, { Router } from "express";

import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { requireAdmin } from "../../http/auth.js";
import { figureRoutes } from "./figures.js";
import { lockRoutes } from "./locks.js";
import { type Worker } from "../uploads/jobs.js";
import { uploadRoutes } from "../uploads/routes.js";
import { moduleAdminRoutes } from "./modules.js";
import { paperRoutes } from "./papers.js";
import { questionAdminRoutes } from "./questions.js";
import { syllabusAdminRoutes } from "./syllabuses.js";

export function adminRoutes(config: Config, db: Db | null, worker: Worker | null = null): Router {
  const router = Router();
  if (!db) {
    router.use((_req, res) => void res.status(503).json({ error: "Database not configured" }));
    return router;
  }
  router.use(requireAdmin(db));
  // Figures carry their own raw body parser; everything else is JSON. A .tex
  // pair can run to a few MB.
  router.use("/figures", figureRoutes(config));
  router.use(express.json({ limit: "10mb" }));
  router.use("/papers", paperRoutes(config, db));
  router.use("/questions", questionAdminRoutes(db));
  router.use("/modules", moduleAdminRoutes(db));
  router.use("/locks", lockRoutes(db));
  router.use("/syllabuses", syllabusAdminRoutes(db));
  router.use("/uploads", uploadRoutes(config, db, worker));
  router.use((_req, res) => void res.status(404).json({ error: "Not found" }));
  return router;
}
