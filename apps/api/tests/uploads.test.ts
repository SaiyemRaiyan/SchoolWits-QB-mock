/**
 * The upload queue. File picking runs anywhere; the queue itself needs a real
 * Postgres (see db.test.ts) and uses the fixture paper. Tectonic is pointed
 * at nothing, so diagrams fail into warnings, as they would on a server
 * without it: a failed diagram never fails an upload.
 */
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig, type Config } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";
import { createSession } from "../src/modules/auth/sessions.js";
import { runJob, type JobRow } from "../src/modules/uploads/jobs.js";
import { pickFiles } from "../src/modules/uploads/read.js";

const url = process.env.TEST_DATABASE_URL;
const ORIGIN = "https://site.example.test";
const fixtures = join(import.meta.dirname, "fixtures");

describe("pickFiles", () => {
  it("tells questions, answers and the PDF apart by Cambridge names", () => {
    expect(pickFiles(["4037_s16_qa_12.tex", "4037_s16_qp_12.pdf", "4037_s16_qp_12.tex"])).toEqual({
      questions: "4037_s16_qp_12.tex",
      answers: "4037_s16_qa_12.tex",
      pdf: "4037_s16_qp_12.pdf",
    });
    expect(pickFiles(["paper.tex", "paper-ms.tex"])).toMatchObject({ questions: "paper.tex", answers: "paper-ms.tex" });
    expect(pickFiles(["only.pdf"]).questions).toBeUndefined();
  });
});

describe.skipIf(!url)("upload queue", () => {
  const pool = new pg.Pool({ connectionString: url });
  let config: Config;
  let app: ReturnType<typeof createApp>;
  let admin = "";
  let dirs: string[] = [];
  let qp = "";
  let qa = "";

  const as = {
    get: (p: string) => request(app).get(p).set("Cookie", admin),
    post: (p: string) => request(app).post(p).set("Cookie", admin).set("Origin", ORIGIN),
    put: (p: string) => request(app).put(p).set("Cookie", admin).set("Origin", ORIGIN),
    delete: (p: string) => request(app).delete(p).set("Cookie", admin).set("Origin", ORIGIN),
  };

  /** Make a job, send both .tex files (the questions in two pieces), queue it. */
  async function upload(mode: "auto" | "review", replace = false) {
    const created = await as.post("/api/admin/uploads").send({
      folder: "5054 S16QP22",
      files: ["5054_s16_qp_22.tex", "5054_s16_qa_22.tex"],
      mode,
      replace,
      subject: "Physics",
    });
    expect(created.status).toBe(201);
    const id = created.body.id as number;
    const half = Math.floor(qp.length / 2);
    const piece = (n: number, offset: number, body: string) =>
      as.put(`/api/admin/uploads/${id}/files/${n}?offset=${offset}`).set("Content-Type", "application/octet-stream").send(Buffer.from(body));
    expect((await piece(0, 0, qp.slice(0, half))).status).toBe(200);
    // Out of order is refused, with where to carry on from.
    expect((await piece(0, 0, qp.slice(half))).status).toBe(409);
    expect((await piece(0, Buffer.byteLength(qp.slice(0, half)), qp.slice(half))).status).toBe(200);
    expect((await as.post(`/api/admin/uploads/${id}/start`)).status).toBe(400); // answers not sent yet
    expect((await piece(1, 0, qa)).status).toBe(200);
    expect((await as.post(`/api/admin/uploads/${id}/start`)).body).toEqual({ queued: true });
    return id;
  }

  /** What the worker does, without its timer. */
  async function work(id: number) {
    const { rows } = await pool.query<JobRow>("update upload_jobs set status = 'running' where id = $1 returning *", [id]);
    await runJob(pool, config, rows[0]!);
    return (await as.get(`/api/admin/uploads/${id}`)).body;
  }

  const exists = (p: string) => access(p).then(() => true, () => false);

  beforeAll(async () => {
    await pool.query("drop schema public cascade; create schema public");
    await migrate(url!, () => {});
    const filesDir = await mkdtemp(join(tmpdir(), "sw-files-"));
    const inbox = await mkdtemp(join(tmpdir(), "sw-inbox-"));
    dirs = [filesDir, inbox];
    config = loadConfig({
      NODE_ENV: "test",
      CORS_ORIGINS: ORIGIN,
      FILES_DIR: filesDir,
      INBOX_DIR: inbox,
      TECTONIC_BIN: "/nonexistent/tectonic",
      FILES_BASE_URL: "https://files.example.test/files",
    });
    app = createApp(config, pool);
    const { rows } = await pool.query<{ id: string }>("insert into users (email) values ('boss@example.com') returning id");
    await pool.query("insert into admin_emails (email) values ('boss@example.com')");
    await pool.query("insert into user_roles (user_id, role) values ($1, 'admin')", [rows[0]!.id]);
    admin = `sw_session=${(await createSession(pool, rows[0]!.id, 1, { userAgent: "test", ip: undefined })).token}`;
    qp = await readFile(join(fixtures, "5054_s16_qp_22.tex"), "utf8");
    qa = await readFile(join(fixtures, "5054_s16_qa_22.tex"), "utf8");
  });
  afterAll(async () => {
    await pool.end();
    for (const d of dirs) await rm(d, { recursive: true, force: true });
  });

  it("is for admins only", async () => {
    expect((await request(app).get("/api/admin/uploads")).status).toBe(401);
  });

  it("refuses files that are not .tex or .pdf", async () => {
    const res = await as.post("/api/admin/uploads").send({ files: ["../evil.tex"] });
    expect(res.status).toBe(400);
    expect((await as.post("/api/admin/uploads").send({ files: ["a.sh"] })).status).toBe(400);
  });

  it("reads a single upload for review, then saves it and deletes its files", async () => {
    const id = await upload("review");
    const job = await work(id);
    expect(job).toMatchObject({ status: "review", label: "5054/22/M/J/16" });
    expect(job.result.questions.length).toBeGreaterThan(0);
    expect(job.warnings.some((w: { code: string }) => w.code === "diagram-failed")).toBe(true);
    expect(await exists(join(config.INBOX_DIR, String(id)))).toBe(true);

    const saved = await as.post(`/api/admin/uploads/${id}/commit`);
    expect(saved.body).toMatchObject({ status: "done", questionCount: job.result.questions.length });
    expect(await exists(join(config.INBOX_DIR, String(id)))).toBe(false);
    expect((await pool.query("select count(*)::int as n from papers")).rows[0].n).toBe(1);
    expect((await as.post(`/api/admin/uploads/${id}/commit`)).status).toBe(409);
  });

  it("skips a bulk upload of a paper already in the bank, unless replacing", async () => {
    const skipped = await work(await upload("auto"));
    expect(skipped).toMatchObject({ status: "skipped", paperKey: "physics|5054|2|2|m-j|2016" });

    const replaced = await work(await upload("auto", true));
    // The fixture reads with no serious warning, so bulk saves it at once.
    expect(replaced.status).toBe("done");
    expect(replaced.result).toBeNull();
  });

  it("lists jobs newest first and removes one", async () => {
    const list = (await as.get("/api/admin/uploads")).body;
    expect(list.length).toBe(3);
    expect(list[0].id).toBeGreaterThan(list[1].id);
    expect(list[0].result).toBeUndefined();
    expect((await as.delete(`/api/admin/uploads/${list[0].id}`)).status).toBe(204);
    expect((await as.get("/api/admin/uploads")).body.length).toBe(2);
  });
});
