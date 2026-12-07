/**
 * GET /api/questions?subject=&paper=&variant=&session=&year=&topic=&text=&paperKey=
 *     questions with their paper; every filter optional, all must match
 * GET /api/questions/paper-keys?subject=&topic=
 *     the papers of a subject that have a question on the topic
 *
 * Public: reading needs no login.
 */
import { Router } from "express";
import { z } from "zod";

import type { Db } from "../../db.js";
import { HttpError, needDb, optionalText, parseQuery } from "../../http/validate.js";
import * as repo from "./repo.js";

const Filters = z.object({
  subject: optionalText,
  paper: optionalText,
  variant: optionalText,
  session: optionalText,
  year: optionalText,
  topic: optionalText,
  text: optionalText,
  paperKey: optionalText,
});

export function questionRoutes(db: Db | null): Router {
  const router = Router();
  router.use(needDb(db));

  router.get("/", async (req, res) => {
    res.json(await repo.searchQuestions(db!, parseQuery(Filters, req)));
  });

  router.get("/paper-keys", async (req, res) => {
    const { subject, topic } = parseQuery(z.object({ subject: optionalText, topic: optionalText }), req);
    if (!subject || !topic) throw new HttpError(400, "subject and topic are both needed");
    res.json(await repo.paperKeysForTopic(db!, subject, topic));
  });

  return router;
}
