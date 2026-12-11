/**
 * How many requests one visitor (by IP, which nginx passes on; see
 * `trust proxy` in app.ts) may make. Counts live in this process's memory:
 * right for one API process. With several (pm2 cluster, a second server)
 * they would need a shared store such as Redis.
 *
 *   everything under /api   300 a minute: reading a paper never comes close
 *   sign-in start/callback  20 per 15 minutes: sign-in is rare, scripts are not
 *                           (/api/auth/me runs on every page, so it is not)
 *   /api/questions          60 a minute: search is the most expensive read
 *
 * The admin upload queue is exempt: a folder goes up in many small pieces,
 * and only a signed-in admin can call it.
 */
import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";

const limit = (windowMs: number, max: number, message: string): RequestHandler =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: message });
    },
  });

export function rateLimits(enabled: boolean) {

  const off: RequestHandler = (_req, _res, next) => next();

  if (!enabled) return { all: off, auth: off, search: off };

  const all = limit(60_000, 300, "Too many requests. Wait a minute and try again.");
  const signInLimit = limit(15 * 60_000, 20, "Too many sign-in attempts. Wait 15 minutes and try again.");
  const signIn: RequestHandler = (req, res, next) =>
    /^\/[^/]+\/(start|callback)$/.test(req.path) ? signInLimit(req, res, next) : next();
  return {
    all: ((req, res, next) =>
      req.path.startsWith("/health") || req.path.startsWith("/admin/uploads") ? next() : all(req, res, next)) as RequestHandler,
    auth: signIn,
    search: limit(60_000, 60, "Too many searches. Wait a minute and try again."),
  };
}
