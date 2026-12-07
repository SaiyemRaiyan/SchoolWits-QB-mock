/**
 * Sign-in, against a real Postgres (see db.test.ts). Google's token endpoint is
 * stood in for by a fake fetch; everything else is the real code path.
 */
import express from "express";
import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";
import { syncAdminEmails } from "../src/db/admin-emails.js";
import { requireAdmin } from "../src/http/auth.js";

const url = process.env.TEST_DATABASE_URL;

const config = loadConfig({
  NODE_ENV: "test",
  PUBLIC_URL: "https://api.example.test",
  SITE_URL: "https://site.example.test",
  CORS_ORIGINS: "https://site.example.test,http://localhost:3000",
  GOOGLE_CLIENT_ID: "client-123",
  GOOGLE_CLIENT_SECRET: "secret-456",
});

const jwt = (claims: Record<string, unknown>) =>
  ["e30", Buffer.from(JSON.stringify(claims)).toString("base64url"), "sig"].join(".");

/** What the fake Google will say next, and what it was sent. */
let person: Record<string, unknown> = {};
let tokenStatus = 200;
let lastTokenRequest: URLSearchParams | null = null;
const fakeFetch = (async (_url: string, init: { body: URLSearchParams }) => {
  lastTokenRequest = init.body;
  const nonce = pendingNonce;
  return new Response(
    JSON.stringify({
      id_token: jwt({
        iss: "https://accounts.google.com",
        aud: "client-123",
        exp: Math.floor(Date.now() / 1000) + 600,
        nonce,
        ...person,
      }),
    }),
    { status: tokenStatus },
  );
}) as unknown as typeof fetch;
let pendingNonce = "";

describe.skipIf(!url)("sign-in", () => {
  const pool = new pg.Pool({ connectionString: url });
  const app = createApp(config, pool, { fetch: fakeFetch });

  /** Runs start, then the callback as Google would, returning the final response. */
  async function signIn(opts: { returnTo?: string; state?: string } = {}) {
    const start = await request(app)
      .get("/api/auth/google/start")
      .query(opts.returnTo ? { returnTo: opts.returnTo } : {});
    expect(start.status).toBe(303);
    const google = new URL(start.headers.location as string);
    pendingNonce = google.searchParams.get("nonce")!;
    const flowCookie = (start.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("sw_signin="))!;
    const callback = await request(app)
      .get("/api/auth/google/callback")
      .query({ code: "code-789", state: opts.state ?? google.searchParams.get("state") })
      .set("Cookie", flowCookie.split(";")[0]!);
    return { start, google, callback };
  }

  const sessionCookie = (res: request.Response) =>
    ((res.headers["set-cookie"] as unknown as string[]) ?? []).find((c) => c.startsWith("sw_session="));

  beforeAll(async () => {
    await pool.query("drop schema public cascade; create schema public");
    await migrate(url!, () => {});
  });
  beforeEach(async () => {
    await pool.query("truncate users, sessions, admin_emails cascade");
    await syncAdminEmails(pool, ["boss@example.com"]);
    person = { sub: "g-1", email: "Student@Example.com", email_verified: true, name: "Sam", picture: "https://p/1" };
    tokenStatus = 200;
  });
  afterAll(() => pool.end());

  it("offers Google when its settings are present", async () => {
    expect((await request(app).get("/api/auth/providers")).body).toEqual({ providers: ["google"] });
  });

  it("sends the browser to Google with state, nonce and PKCE", async () => {
    const { start, google } = await signIn();
    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("client_id")).toBe("client-123");
    expect(google.searchParams.get("redirect_uri")).toBe("https://api.example.test/api/auth/google/callback");
    expect(google.searchParams.get("code_challenge_method")).toBe("S256");
    expect(google.searchParams.get("state")).toHaveLength(43);
    const flow = (start.headers["set-cookie"] as unknown as string[]).find((c) => c.startsWith("sw_signin="))!;
    expect(flow).toMatch(/HttpOnly/);
    expect(flow).toMatch(/SameSite=Lax/);
    expect(flow).toMatch(/Secure/);
  });

  it("signs in, remembers the session, and sends the browser back", async () => {
    const { callback } = await signIn({ returnTo: "http://localhost:3000/browse?code=5054" });
    expect(callback.status).toBe(303);
    expect(callback.headers.location).toBe("http://localhost:3000/browse?code=5054");
    expect(lastTokenRequest!.get("client_secret")).toBe("secret-456");
    expect(lastTokenRequest!.get("code_verifier")).toHaveLength(43);

    const cookie = sessionCookie(callback)!;
    expect(cookie).toMatch(/HttpOnly/);
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie.split(";")[0]!);
    expect(me.body).toMatchObject({
      user: { email: "student@example.com", name: "Sam", avatarUrl: "https://p/1" },
      roles: [],
      admin: false,
    });

    // Only the hash is stored, never the token itself.
    const token = cookie.split(";")[0]!.slice("sw_session=".length);
    const { rows } = await pool.query("select encode(id, 'hex') as id from sessions");
    expect(rows).toHaveLength(1);
    expect(rows[0].id).not.toContain(token);
  });

  it("is one user across sign-ins, and keeps the name up to date", async () => {
    await signIn();
    person = { ...person, name: "Sam Lee" };
    await signIn();
    const { rows } = await pool.query("select name from users");
    expect(rows).toEqual([{ name: "Sam Lee" }]);
  });

  it("gives admin to a verified admin email, and takes it away when removed", async () => {
    person = { sub: "g-2", email: "boss@example.com", email_verified: true };
    const { callback } = await signIn();
    const cookie = sessionCookie(callback)!.split(";")[0]!;
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).body.admin).toBe(true);

    await syncAdminEmails(pool, []);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).body.admin).toBe(false);
  });

  it("never gives admin to an unverified email", async () => {
    person = { sub: "g-3", email: "boss@example.com", email_verified: false };
    const { callback } = await signIn();
    const me = await request(app).get("/api/auth/me").set("Cookie", sessionCookie(callback)!.split(";")[0]!);
    expect(me.body.admin).toBe(false);
  });

  it("guards admin routes", async () => {
    const guarded = express();
    guarded.get("/x", requireAdmin(pool), (_req, res) => void res.json({ ok: true }));
    expect((await request(guarded).get("/x")).status).toBe(401);

    const { callback } = await signIn();
    const student = sessionCookie(callback)!.split(";")[0]!;
    expect((await request(guarded).get("/x").set("Cookie", student)).status).toBe(403);

    person = { sub: "g-2", email: "boss@example.com", email_verified: true };
    const boss = sessionCookie((await signIn()).callback)!.split(";")[0]!;
    expect((await request(guarded).get("/x").set("Cookie", boss)).body).toEqual({ ok: true });
  });

  it("refuses a callback whose state does not match", async () => {
    const { callback } = await signIn({ state: "forged" });
    expect(callback.headers.location).toBe("https://site.example.test/#signin=failed");
    expect(sessionCookie(callback)).toBeUndefined();
  });

  it("refuses a callback with no sign-in started", async () => {
    const res = await request(app).get("/api/auth/google/callback").query({ code: "x", state: "y" });
    expect(res.headers.location).toBe("https://site.example.test/#signin=failed");
    expect(sessionCookie(res)).toBeUndefined();
  });

  it("refuses an ID token for another app or with another nonce", async () => {
    person = { ...person, aud: "someone-else" };
    expect(sessionCookie((await signIn()).callback)).toBeUndefined();
    person = { ...person, aud: "client-123", nonce: "replayed" };
    expect(sessionCookie((await signIn()).callback)).toBeUndefined();
  });

  it("reports a refused code", async () => {
    tokenStatus = 400;
    const { callback } = await signIn({ returnTo: "https://site.example.test/upload" });
    expect(callback.headers.location).toBe("https://site.example.test/upload#signin=failed");
  });

  it("never sends the browser to a site that is not ours", async () => {
    const { callback } = await signIn({ returnTo: "https://evil.example/steal" });
    expect(callback.headers.location).toBe("https://site.example.test/");
  });

  it("signs out: the session row is gone", async () => {
    const cookie = sessionCookie((await signIn()).callback)!.split(";")[0]!;
    const out = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookie)
      .set("Origin", "https://site.example.test");
    expect(out.status).toBe(204);
    expect((await pool.query("select count(*)::int as n from sessions")).rows[0].n).toBe(0);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).body.user).toBeNull();
  });

  it("refuses a write from another site, or with the cookie and no Origin", async () => {
    const cookie = sessionCookie((await signIn()).callback)!.split(";")[0]!;
    const evil = await request(app).post("/api/auth/logout").set("Cookie", cookie).set("Origin", "https://evil.example");
    expect(evil.status).toBe(403);
    expect((await request(app).post("/api/auth/logout").set("Cookie", cookie)).status).toBe(403);
    expect((await pool.query("select count(*)::int as n from sessions")).rows[0].n).toBe(1);
  });

  it("says signed out for no cookie or a made-up one", async () => {
    expect((await request(app).get("/api/auth/me")).body).toEqual({ user: null, roles: [], admin: false });
    const fake = await request(app).get("/api/auth/me").set("Cookie", "sw_session=made-up");
    expect(fake.body.user).toBeNull();
  });
});
