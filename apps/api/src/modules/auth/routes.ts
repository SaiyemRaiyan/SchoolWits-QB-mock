/**
 * GET  /api/auth/providers                    the sign-in ways this server offers
 * GET  /api/auth/me                           { user, roles, admin }; user is null when signed out
 * GET  /api/auth/:provider/start?returnTo=    sends the browser to the provider
 * GET  /api/auth/:provider/callback           the provider sends it back here
 * POST /api/auth/logout                       ends the session
 *
 * After a sign-in the browser goes back to returnTo, which must be one of our
 * own addresses (CORS_ORIGINS, SITE_URL or this API). Anything else goes to
 * SITE_URL: an open redirect would let a stranger's link end on any site.
 * A failed or cancelled sign-in comes back with #signin=failed or #signin=cancelled.
 */
import { Router, type CookieOptions, type Request, type Response } from "express";
import type { Config } from "../../config.js";
import type { Db } from "../../db.js";
import { callerOf, readCookie, SESSION_COOKIE } from "../../http/auth.js";
import type { AuthProvider } from "./providers/provider.js";
import { createSession, deleteSession } from "./sessions.js";
import { signInIdentity } from "./users.js";

/** Holds state, PKCE verifier, nonce and returnTo between start and callback. */
const FLOW_COOKIE = "sw_signin";
const FLOW_MINUTES = 10;

type Flow = { p: string; s: string; v: string; n: string; r: string };

export function allowedOrigins(config: Config): Set<string> {
  return new Set([...config.CORS_ORIGINS, new URL(config.PUBLIC_URL).origin, new URL(config.SITE_URL).origin]);
}

export function authRoutes(config: Config, db: Db | null, providers: Map<string, AuthProvider>): Router {
  const router = Router();
  const secure = config.PUBLIC_URL.startsWith("https://");
  const origins = allowedOrigins(config);
  const base = config.PUBLIC_URL.replace(/\/+$/, "");
  const redirectUri = (id: string) => `${base}/api/auth/${id}/callback`;

  const cookie = (extra: CookieOptions): CookieOptions => ({
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    ...extra,
  });

  /** returnTo if it is one of ours, else the site's home. */
  const safeReturn = (value: unknown): string => {
    if (typeof value === "string" && value.length < 2000) {
      try {
        const url = new URL(value);
        if (origins.has(url.origin)) return url.toString();
      } catch {
        // not a URL: fall through
      }
    }
    return config.SITE_URL;
  };

  const back = (res: Response, to: string, outcome: "failed" | "cancelled") => {
    const url = new URL(to);
    url.hash = `signin=${outcome}`;
    res.redirect(303, url.toString());
  };

  router.get("/providers", (_req, res) => {
    res.json({ providers: [...providers.keys()] });
  });

  router.get("/me", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!db) {
      res.json({ user: null, roles: [], admin: false });
      return;
    }
    const caller = await callerOf(req, res, db);
    res.json({
      user: caller?.user ?? null,
      roles: caller?.roles ?? [],
      admin: caller?.roles.includes("admin") ?? false,
    });
  });

  router.get("/:provider/start", (req, res) => {
    const provider = providers.get(req.params.provider);
    if (!provider || !db) {
      res.status(404).json({ error: "No such sign-in provider" });
      return;
    }
    const started = provider.start(redirectUri(provider.id));
    const flow: Flow = {
      p: provider.id,
      s: started.state,
      v: started.verifier,
      n: started.nonce,
      r: safeReturn(req.query.returnTo),
    };
    res.cookie(
      FLOW_COOKIE,
      Buffer.from(JSON.stringify(flow)).toString("base64url"),
      cookie({ path: "/api/auth", maxAge: FLOW_MINUTES * 60_000 }),
    );
    res.set("Cache-Control", "no-store");
    res.redirect(303, started.url);
  });

  router.get("/:provider/callback", async (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    const provider = providers.get(req.params.provider as string);
    const raw = readFlow(readCookie(req, FLOW_COOKIE));
    // The cookie came from the browser: check its returnTo again.
    const flow = raw && { ...raw, r: safeReturn(raw.r) };
    res.clearCookie(FLOW_COOKIE, cookie({ path: "/api/auth" }));

    // No flow, another provider's flow, or a state that does not match: this
    // callback was not started by this browser. Never sign anyone in from it.
    if (!provider || !db || !flow || flow.p !== provider.id || req.query.state !== flow.s) {
      back(res, flow?.r ?? config.SITE_URL, "failed");
      return;
    }
    if (typeof req.query.error === "string") {
      back(res, flow.r, req.query.error === "access_denied" ? "cancelled" : "failed");
      return;
    }
    if (typeof req.query.code !== "string" || !req.query.code) {
      back(res, flow.r, "failed");
      return;
    }

    try {
      const identity = await provider.callback({
        code: req.query.code,
        redirectUri: redirectUri(provider.id),
        verifier: flow.v,
        nonce: flow.n,
      });
      const user = await signInIdentity(db, identity);
      const session = await createSession(db, user.id, config.SESSION_DAYS, {
        userAgent: req.get("user-agent") ?? "",
        ip: req.ip,
      });
      res.cookie(SESSION_COOKIE, session.token, cookie({ expires: session.expires }));
      res.redirect(303, flow.r);
    } catch (err) {
      console.error(`Sign-in with ${provider.id} failed:`, (err as Error).message);
      back(res, flow.r, "failed");
    }
  });

  router.post("/logout", async (req, res) => {
    if (db) await deleteSession(db, readCookie(req, SESSION_COOKIE));
    res.clearCookie(SESSION_COOKIE, cookie({}));
    res.status(204).end();
  });

  return router;
}

function readFlow(raw: string): Flow | null {
  if (!raw || raw.length > 4000) return null;
  try {
    const flow = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<Flow>;
    const ok = (["p", "s", "v", "n", "r"] as const).every((k) => typeof flow[k] === "string" && flow[k]);
    return ok ? (flow as Flow) : null;
  } catch {
    return null;
  }
}
