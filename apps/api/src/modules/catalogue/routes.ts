/**
 * GET /api/papers                  every paper
 * GET /api/syllabuses              the subject catalogue
 * GET /api/facets                  filter values and counts
 * GET /api/topics?subject=Physics  one subject's topics
 *
 * Public: reading needs no login.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { needDb, optionalText, parseQuery } from "../../http/validate.js";
import * as repo from "./repo.js";

export function catalogueRoutes(db: Db | null): Router {
  const router = Router();
  // Per route, not router.use: this router sits at /api and must not catch other paths.
  const ready = needDb(db);
  const d = () => db!;

  router.get("/papers", ready, async (_req, res) => {
    res.json(await repo.listPapers(d()));
  });

  router.get("/syllabuses", ready, async (_req, res) => {
    res.json(await repo.listSyllabuses(d()));
  });

  router.get("/facets", ready, async (_req, res) => {
    res.json(await repo.facets(d()));
  });

  router.get("/topics", ready, async (req, res) => {
    const { subject } = parseQuery(z.object({ subject: optionalText }), req);
    res.json(subject ? await repo.topicsForSubject(d(), subject) : []);
  });

  return router;
}
