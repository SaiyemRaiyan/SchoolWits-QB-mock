/**
 * Small HTTP helpers shared by every module.
 */
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import type { Db } from "../db.js";

/** An error the client caused; its message is sent back. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Parse req.query with a zod schema, or answer 400 with what was wrong. */
export function parseQuery<S extends z.ZodType>(schema: S, req: Request): z.infer<S> {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, z.prettifyError(parsed.error));
  return parsed.data;
}

/** A routes file needs a database; without one every route answers 503. */
export function needDb(db: Db | null) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!db) res.status(503).json({ error: "Database not configured" });
    else next();
  };
}

/** A filter value from the query string: trimmed, empty means "not set". */
export const optionalText = z
  .string()
  .max(200)
  .optional()
  .transform((s) => (s ?? "").trim() || undefined);

/** The same sort the site used: by code unit, empties removed, no repeats. */
export function uniqSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort();
}
