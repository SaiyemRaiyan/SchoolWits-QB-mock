import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

// No database needed: the limits run before any route.
const appWith = (RATE_LIMIT?: "on" | "off") => createApp(loadConfig({ NODE_ENV: "test", RATE_LIMIT }), null);

describe("rate limits", () => {
  it("stops a burst of searches with a plain message", async () => {
    const app = appWith("on");
    for (let i = 0; i < 60; i++) expect((await request(app).get("/api/questions?text=force")).status).not.toBe(429);
    const res = await request(app).get("/api/questions?text=force");
    expect(res.status).toBe(429);
    expect(res.body.error).toBe("Too many searches. Wait a minute and try again.");
    expect(res.headers["ratelimit-policy"]).toBeDefined();
  });

  it("limits starting a sign-in, not the check every page makes", async () => {
    const app = appWith("on");
    for (let i = 0; i < 20; i++) await request(app).get("/api/auth/google/start");
    const res = await request(app).get("/api/auth/google/start");
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/sign-in attempts/);
    for (let i = 0; i < 25; i++) expect((await request(app).get("/api/auth/me")).status).not.toBe(429);
  });

  it("is off in tests unless asked for", async () => {
    const app = appWith();
    for (let i = 0; i < 70; i++) expect((await request(app).get("/api/questions")).status).not.toBe(429);
  });
});
