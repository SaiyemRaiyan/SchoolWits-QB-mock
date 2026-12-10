/**
 * GET /api/modules                 every module, with its question uids
 * GET /api/modules/:id             one module, 404 if there is none
 * GET /api/modules/:id/questions   its questions, with its edited copies
 *
 * Public: reading needs no login. Saving comes with the admin routes.
 */
import { Router, type Request } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { isAdmin } from "../../http/auth.js";
import { HttpError, needDb } from "../../http/validate.js";
import * as repo from "./repo.js";

const Id = z.coerce.number().int().positive().max(2 ** 53);

function moduleId(req: Request): number {
  const parsed = Id.safeParse(req.params.id);
  if (!parsed.success) throw new HttpError(400, "The module id must be a positive whole number");
  return parsed.data;
}

export function moduleRoutes(db: Db | null): Router {
  const router = Router();
  router.use(needDb(db));

  router.get("/", async (_req, res) => {
    res.json(await repo.listModules(db!));
  });

  router.get("/:id", async (req, res) => {
    const mod = await repo.getModule(db!, moduleId(req));
    if (!mod) throw new HttpError(404, "No such module");
    res.json(mod);
  });

  router.get("/:id/questions", async (req, res) => {
    const id = moduleId(req);
    res.json(await repo.moduleQuestions(db!, id, await isAdmin(req, res, db!)));
  });

  return router;
}
