import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import type { Db } from "../src/db.js";

const config = loadConfig({ NODE_ENV: "test", CORS_ORIGINS: "https://schoolwits.com" });

const answering: Db = {
  query: (async () => ({ rows: [{ database: "schoolwits", version: "16.15" }] })) as never,
  end: async () => {},
  connect: (async () => {
    throw new Error("not in these tests");
  }) as never,
};
const failing: Db = {
  query: (async () => {
    throw new Error("password authentication failed for user schoolwits");
  }) as never,
  end: async () => {},
  connect: (async () => {
    throw new Error("not in these tests");
  }) as never,
};

describe("health", () => {
  it("says the process is up", async () => {
    const res = await request(createApp(config, null)).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("reports the database when it answers", async () => {
    const res = await request(createApp(config, answering)).get("/api/health/db");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, database: "schoolwits" });
  });

  it("says 503 without leaking the database error", async () => {
    const res = await request(createApp(config, failing)).get("/api/health/db");
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain("schoolwits");
  });

  it("says 503 when no database is configured", async () => {
    const res = await request(createApp(config, null)).get("/api/health/db");
    expect(res.status).toBe(503);
  });

  it("answers unknown API paths with JSON 404", async () => {
    const res = await request(createApp(config, null)).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Not found");
  });

  it("allows only the configured browser origins", async () => {
    const app = createApp(config, null);
    const ok = await request(app).get("/api/health").set("Origin", "https://schoolwits.com");
    const bad = await request(app).get("/api/health").set("Origin", "https://evil.example");
    expect(ok.headers["access-control-allow-origin"]).toBe("https://schoolwits.com");
    expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("rejects a bad environment at start", () => {
    expect(() => loadConfig({ PORT: "abc" })).toThrow(/Bad environment/);
  });
});
