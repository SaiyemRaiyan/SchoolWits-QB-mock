/**
 * Who is calling, and may they. The UI's admin checks are presentation; these
 * are the real ones.
 */
import type { NextFunction, Request, RequestHandler, Response } from "express";

import type { Db } from "../db.js";
import { readSession } from "../modules/auth/sessions.js";
import { rolesOf, type User } from "../modules/auth/users.js";

export const SESSION_COOKIE = "sw_session";

/** One cookie's value from the request, without a cookie-parsing dependency. */
export function readCookie(req: Request, name: string): string {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return "";
      }
    }
  }
  return "";
}

export type Caller = { user: User; roles: string[] } | null;

/** The signed-in user and their roles, read once per request. */
export async function callerOf(req: Request, res: Response, db: Db): Promise<Caller> {
  if (res.locals.caller !== undefined) return res.locals.caller as Caller;
  const user = await readSession(db, readCookie(req, SESSION_COOKIE));
  const caller = user ? { user, roles: await rolesOf(db, user.id) } : null;
  res.locals.caller = caller;
  return caller;
}

/**
 * Whether the caller is an admin, for routes that are public but show admins
 * more. The answer differs by cookie, so the response must not be shared.
 */
export async function isAdmin(req: Request, res: Response, db: Db): Promise<boolean> {
  res.set("Vary", "Cookie");
  const admin = (await callerOf(req, res, db))?.roles.includes("admin") ?? false;
  if (admin) res.set("Cache-Control", "private, no-store");
  return admin;
}

export function requireUser(db: Db): RequestHandler {
  return async (req, res, next) => {
    if (await callerOf(req, res, db)) next();
    else res.status(401).json({ error: "Sign in first" });
  };
}

export function requireAdmin(db: Db): RequestHandler {
  return async (req, res, next) => {
    const caller = await callerOf(req, res, db);
    if (!caller) res.status(401).json({ error: "Sign in first" });
    else if (!caller.roles.includes("admin")) res.status(403).json({ error: "Admins only" });
    else next();
  };
}

/**
 * A write (POST, PUT, PATCH, DELETE) must come from one of our own pages. The
 * session cookie is SameSite=Lax, and this closes the rest: a form on another
 * site cannot post with it. A write with no Origin is refused when it carries
 * the cookie (browsers always send Origin on such requests).
 */
export function checkOrigin(allowed: Set<string>): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    const origin = req.get("origin");
    if (origin ? allowed.has(origin) : !readCookie(req, SESSION_COOKIE)) return next();
    res.status(403).json({ error: "This request must come from a School Wits page" });
  };
}
