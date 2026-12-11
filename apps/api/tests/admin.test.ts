/**
 * The admin routes, against a real Postgres (see db.test.ts), with the real
 * parser on a real paper (fixtures/: 5054 Physics, M/J 2016, paper 22, question
 * and answers .tex as uploaded) and a scratch files folder.
 */
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";
import { createSession } from "../src/modules/auth/sessions.js";
import { protectSolutionFiles } from "../src/modules/files/protect.js";

const url = process.env.TEST_DATABASE_URL;
const ORIGIN = "https://site.example.test";
const fixtures = join(import.meta.dirname, "fixtures");

describe.skipIf(!url)("admin routes", () => {
  const pool = new pg.Pool({ connectionString: url });
  let filesDir = "";
  let privateDir = "";
  let config: ReturnType<typeof loadConfig>;
  let app: ReturnType<typeof createApp>;
  let admin = "";
  let student = "";
  let qpTex = "";
  let qaTex = "";

  /** A request as the admin, from our own site. */
  const as = (cookie: string) => ({
    get: (p: string) => request(app).get(p).set("Cookie", cookie),
    post: (p: string) => request(app).post(p).set("Cookie", cookie).set("Origin", ORIGIN),
    put: (p: string) => request(app).put(p).set("Cookie", cookie).set("Origin", ORIGIN),
    delete: (p: string) => request(app).delete(p).set("Cookie", cookie).set("Origin", ORIGIN),
  });

  async function userWithSession(email: string, isAdmin: boolean): Promise<string> {
    const { rows } = await pool.query<{ id: string }>("insert into users (email) values ($1) returning id", [email]);
    if (isAdmin) {
      await pool.query("insert into admin_emails (email) values ($1)", [email]);
      await pool.query("insert into user_roles (user_id, role) values ($1, 'admin')", [rows[0]!.id]);
    }
    const { token } = await createSession(pool, rows[0]!.id, 1, { userAgent: "test", ip: undefined });
    return `sw_session=${token}`;
  }

  const counts = async () =>
    (
      await pool.query(`select (select count(*)::int from papers) as papers, (select count(*)::int from questions) as questions,
        (select count(*)::int from paper_images) as images, (select count(*)::int from module_questions) as links`)
    ).rows[0];

  beforeAll(async () => {
    await pool.query("drop schema public cascade; create schema public");
    await migrate(url!, () => {});
    filesDir = await mkdtemp(join(tmpdir(), "sw-files-"));
    privateDir = await mkdtemp(join(tmpdir(), "sw-private-"));
    config = loadConfig({
      NODE_ENV: "test",
      CORS_ORIGINS: ORIGIN,
      FILES_DIR: filesDir,
      PRIVATE_FILES_DIR: privateDir,
      FILES_BASE_URL: "https://files.example.test/files",
      PUBLIC_URL: "https://api.example.test",
    });
    app = createApp(config, pool);
    admin = await userWithSession("boss@example.com", true);
    student = await userWithSession("student@example.com", false);
    qpTex = await readFile(join(fixtures, "5054_s16_qp_22.tex"), "utf8");
    qaTex = await readFile(join(fixtures, "5054_s16_qa_22.tex"), "utf8");
  });
  afterAll(async () => {
    await pool.end();
    await rm(filesDir, { recursive: true, force: true });
    await rm(privateDir, { recursive: true, force: true });
  });

  it("lets only admins in", async () => {
    expect((await request(app).post("/api/admin/papers/parse").send({ qpTex })).status).toBe(401);
    expect((await as(student).post("/api/admin/papers/parse").send({ qpTex })).status).toBe(403);
    expect((await as(student).delete("/api/admin/modules/1")).status).toBe(403);
  });

  it("refuses an admin write from another site", async () => {
    const res = await request(app)
      .post("/api/admin/papers/parse")
      .set("Cookie", admin)
      .set("Origin", "https://evil.example")
      .send({ qpTex });
    expect(res.status).toBe(403);
  });

  let figureName = "";
  it("previews a parse without saving anything", async () => {
    const res = await as(admin).post("/api/admin/papers/parse").send({ qpTex, qaTex });
    expect(res.status).toBe(200);
    expect(res.body.committed).toBe(false);
    expect(res.body.paper).toMatchObject({ subjectCode: "5054", paper: "2", variant: "2", session: "M/J", year: "2016" });
    expect(res.body.sourcePdf).toBe("5054_s16_qp_22.pdf");
    expect(res.body.questions).toHaveLength(11);
    // The figures the browser would cut from the PDF and upload by these names.
    const names = [...JSON.stringify(res.body.questions).matchAll(/"file":"([^"]+)"/g)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThan(0);
    figureName = names[0]!;
    expect(await counts()).toMatchObject({ papers: 0, questions: 0 });
  });

  let figureUrl = "";
  it("saves a paper's figure to disk", async () => {
    const png = Buffer.from("89504e470d0a1a0a0000", "hex");
    const res = await as(admin)
      .post(`/api/admin/figures/paper?paperId=5054/22/M/J/16&name=${figureName}`)
      .set("Content-Type", "image/png")
      .send(png);
    expect(res.status).toBe(201);
    figureUrl = res.body.url;
    expect(figureUrl).toBe(`https://files.example.test/files/question-images/5054-22-m-j-16/${figureName}`);
    const onDisk = await readFile(join(filesDir, "question-images/5054-22-m-j-16", figureName));
    expect(onDisk.equals(png)).toBe(true);
  });

  it("refuses a figure that is not an image, or named for another type, or too big", async () => {
    const post = (name: string, type: string, body: Buffer) =>
      as(admin).post(`/api/admin/figures/paper?paperId=x&name=${name}`).set("Content-Type", type).send(body);
    expect((await post("a.html", "text/html", Buffer.from("<script>"))).status).toBe(415);
    expect((await post("a.svg", "image/png", Buffer.from("x"))).status).toBe(400);
    expect((await post("a.png", "image/png", Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
    const sneaky = await post("..%2F..%2Fescape.png", "image/png", Buffer.from("x"));
    expect(sneaky.body.url).toMatch(/question-images\/x\/escape\.png$/);
  });

  it("answers 422 for a file with no paper in it", async () => {
    const res = await as(admin).post("/api/admin/papers/parse").send({ qpTex: "hello" });
    expect(res.status).toBe(422);
    expect(res.body.warnings.length).toBeGreaterThan(0);
  });

  it("saves the parse, with the figure's address in the content", async () => {
    const images = { [figureName]: figureUrl };
    const res = await as(admin).post("/api/admin/papers/parse").send({ qpTex, qaTex, images, subject: "Physics", commit: true });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ committed: true, questionCount: 11 });
    expect(await counts()).toMatchObject({ papers: 1, questions: 11, images: 1 });

    const { rows } = await pool.query("select p.subject, p.label, q.content::text as content, q.q_text from questions q join papers p on p.id = q.paper_id order by q.question_number");
    expect(rows[0].subject).toBe("Physics");
    expect(rows[0].label).toBe("5054/22/M/J/16");
    expect(rows.some((r) => r.content.includes(figureUrl))).toBe(true);
    expect(rows[0].q_text.length).toBeGreaterThan(10);
    const img = await pool.query("select storage_path from paper_images");
    expect(img.rows[0].storage_path).toBe(`question-images/5054-22-m-j-16/${figureName}`);

    // The public routes see it at once.
    const word = rows[0].q_text.split(/\s+/).find((w: string) => /^[a-z]{5,}$/i.test(w));
    const found = await request(app).get("/api/questions").query({ text: word });
    expect(found.body.length).toBeGreaterThan(0);
  });

  it("updates, not duplicates, when the same paper is saved again", async () => {
    // As the upload page does: the subject is sent every time (it is part of the paper's key).
    await as(admin).post("/api/admin/papers/parse").send({ qpTex, subject: "Physics", commit: true });
    expect(await counts()).toMatchObject({ papers: 1, questions: 11 });
  });

  let questionId = 0;
  let leaf: { path: (string | number)[]; value: string } = { path: [], value: "" };
  it("edits a question in the bank, and its search text with it", async () => {
    questionId = Number((await pool.query("select id from questions order by question_number limit 1")).rows[0].id);
    const leaves = await as(admin).post(`/api/admin/questions/${questionId}/edit`).send({});
    expect(leaves.status).toBe(200);
    leaf = leaves.body.leaves.find((l: { kind: string }) => l.kind === "text");
    expect(leaf).toBeDefined();

    const saved = await as(admin)
      .post(`/api/admin/questions/${questionId}/edit`)
      .send({ edits: [{ path: leaf.path, value: "Zebracrossing question text" }] });
    expect(saved.body).toMatchObject({ saved: true, applied: 1 });
    const found = await request(app).get("/api/questions").query({ text: "zebracrossing" });
    expect(found.body.map((q: { pk: number }) => q.pk)).toEqual([questionId]);
  });

  it("refuses an edit to a path that is not an editable leaf", async () => {
    const res = await as(admin)
      .post(`/api/admin/questions/${questionId}/edit`)
      .send({ edits: [{ path: ["number"], value: "99" }] });
    expect(res.status).toBe(422);
  });

  let moduleId = 0;
  let uids: string[] = [];
  it("saves a module with its questions in order", async () => {
    uids = (await request(app).get("/api/questions")).body.map((q: { uid: string }) => q.uid).reverse();
    const res = await as(admin)
      .put("/api/admin/modules")
      .send({ title: "Forces", subject: "Physics", topics: ["A", "A", " B "], premium: true, price: 120, questionUids: uids });
    expect(res.status).toBe(200);
    moduleId = res.body.id;
    const mod = (await request(app).get(`/api/modules/${moduleId}`)).body;
    expect(mod).toMatchObject({ title: "Forces", topics: ["A", "B"], price: 120, questionUids: uids });
  });

  it("edits a module's own copy without touching the bank, then resets it", async () => {
    const res = await as(admin)
      .post(`/api/admin/questions/${questionId}/edit`)
      .send({ moduleId, edits: [{ path: leaf.path, value: "Module only wording" }] });
    expect(res.body).toMatchObject({ saved: true, edited: true });
    const inModule = (await request(app).get(`/api/modules/${moduleId}/questions`)).body.find((q: { pk: number }) => q.pk === questionId);
    expect(JSON.stringify(inModule.content)).toContain("Module only wording");
    const bank = await pool.query("select content::text as c from questions where id = $1", [questionId]);
    expect(bank.rows[0].c).not.toContain("Module only wording");

    // Saving the module again keeps the copy: links are upserted, not re-made.
    await as(admin).put("/api/admin/modules").send({ id: moduleId, title: "Forces 2", questionUids: uids });
    const kept = await pool.query("select count(*)::int as n from module_questions where content_override is not null");
    expect(kept.rows[0].n).toBe(1);

    const reset = await as(admin).post(`/api/admin/questions/${questionId}/edit`).send({ moduleId, reset: true });
    expect(reset.body).toMatchObject({ saved: true, edited: false });
  });

  it("refuses to save a module when a question cannot be found, and changes nothing", async () => {
    const res = await as(admin).put("/api/admin/modules").send({ id: moduleId, title: "X", questionUids: [...uids, "nope::1"] });
    expect(res.status).toBe(422);
    expect((await request(app).get(`/api/modules/${moduleId}`)).body).toMatchObject({ title: "Forces 2", questionUids: uids });
  });

  it("drops the questions left out of a module, and links one back", async () => {
    await as(admin).put("/api/admin/modules").send({ id: moduleId, title: "Forces 2", questionUids: [uids[0]] });
    expect((await counts()).links).toBe(1);
    const res = await as(admin).post(`/api/admin/modules/${moduleId}/questions`).send({ questionPk: questionId, sortOrder: 1 });
    expect(res.status).toBe(204);
    expect((await counts()).links).toBe(2);
  });

  it("sets and clears a question's video", async () => {
    const uid = (await request(app).get("/api/questions")).body.find((q: { pk: number }) => q.pk === questionId).uid;
    const set = await as(admin).put("/api/admin/questions/video").send({ uid, videoId: "dQw4w9WgXcQ" });
    expect(set.body).toMatchObject({ uid, videoId: "dQw4w9WgXcQ", videoUrl: "" });
    const url2 = await as(admin).put("/api/admin/questions/video").send({ uid, videoUrl: "https://example.com/v" });
    expect(url2.body).toMatchObject({ videoId: "", videoUrl: "https://example.com/v" });
    expect((await as(admin).put("/api/admin/questions/video").send({ uid, videoId: "short" })).status).toBe(400);
  });

  it("shows and hides videos per question and per paper; the public sees only shown ones", async () => {
    const key = (await request(app).get("/api/papers")).body[0].paperKey;
    const publicVideo = async () =>
      (await request(app).get(`/api/questions?paperKey=${encodeURIComponent(key)}`)).body.find(
        (q: { pk: number }) => q.pk === questionId,
      ).videoUrl;
    const adminVideo = async () =>
      (await as(admin).get(`/api/questions?paperKey=${encodeURIComponent(key)}`)).body.find(
        (q: { pk: number }) => q.pk === questionId,
      ).videoUrl;
    expect(await publicVideo()).toBe("");
    expect(await adminVideo()).toBe("https://example.com/v");

    const papers = (await as(admin).get("/api/admin/locks/papers")).body;
    expect(papers[0]).toMatchObject({ paperKey: key, videos: 1, videosShown: 0 });
    const number = (await as(admin).get(`/api/admin/locks/questions?paperKey=${encodeURIComponent(key)}`)).body.find(
      (q: { hasVideo: boolean }) => q.hasVideo,
    ).number;

    expect((await as(admin).put("/api/admin/locks").send({ paperKey: key, numbers: [number], video: true })).body).toEqual({
      updated: 1,
    });
    expect(await publicVideo()).toBe("https://example.com/v");
    await as(admin).put("/api/admin/locks").send({ paperKey: key, video: false });
    expect(await publicVideo()).toBe("");

    expect((await as(admin).put("/api/admin/locks").send({ paperKey: key })).status).toBe(400);
    expect((await as(admin).put("/api/admin/locks").send({ paperKey: "nope", video: true })).status).toBe(404);
    expect((await as(student).get("/api/admin/locks/papers")).status).toBe(403);
  });

  it("adds, edits and removes a subject in the catalogue, with plain errors", async () => {
    expect((await as(student).get("/api/admin/syllabuses")).status).toBe(403);

    const bad = await as(admin).post("/api/admin/syllabuses").send({ code: "12", title: "", qualification: "IGCSE" });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toContain("A syllabus code is four digits");
    expect(bad.body.error).toContain("Give the subject a name.");

    const added = await as(admin).post("/api/admin/syllabuses").send({ code: "0452", title: "Accounting", qualification: "IGCSE" });
    expect(added.status).toBe(201);
    expect(added.body).toMatchObject({ code: "0452", board: "Cambridge", paperCount: 0 });
    expect((await as(admin).post("/api/admin/syllabuses").send({ code: "0452", title: "Again", qualification: "IGCSE" })).status).toBe(409);
    expect((await request(app).get("/api/syllabuses")).body).toContainEqual(expect.objectContaining({ code: "0452", qualification: "IGCSE" }));

    const edited = await as(admin).put("/api/admin/syllabuses/0452").send({ title: "Accounting", qualification: "IGCSE", sortOrder: 3 });
    expect(edited.body).toMatchObject({ sortOrder: 3 });
    expect((await as(admin).put("/api/admin/syllabuses/9999").send({ title: "X", qualification: "Y" })).status).toBe(404);

    // A code papers use cannot be removed.
    const used = (await request(app).get("/api/papers")).body[0].subjectCode as string;
    await pool.query("insert into syllabuses (code, title, qualification) values ($1, 'Physics', 'O Level') on conflict do nothing", [used]);
    const refused = await as(admin).delete(`/api/admin/syllabuses/${used}`);
    expect(refused.status).toBe(409);
    expect(refused.body.error).toMatch(/paper/);

    expect((await as(admin).delete("/api/admin/syllabuses/0452")).status).toBe(204);
  });

  it("keeps a worked solution's diagram private until the solution is shown", async () => {
    const rel = "question-images/p1/diagram-abc.svg";
    await mkdir(join(filesDir, "question-images/p1"), { recursive: true });
    await writeFile(join(filesDir, rel), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const img = `<img data-diagram src="https://files.example.test/files/${rel}" alt="Diagram">`;
    const { rows } = await pool.query<{ id: string; content: Record<string, unknown> }>(
      `update questions set solution_visible = false,
         content = jsonb_set(content, '{answer}', jsonb_build_object('markScheme', '[]'::jsonb, 'workedSolution', $1::jsonb))
       where id = (select min(id) from questions) returning id, content`,
      [JSON.stringify([{ ref: null, heading: null, html: img }])],
    );

    const { contents, moved } = await protectSolutionFiles(config, [rows[0]!.content]);
    expect(moved).toBe(1);
    await pool.query("update questions set content = $2 where id = $1", [rows[0]!.id, JSON.stringify(contents[0])]);
    expect(JSON.stringify(contents[0])).toContain(`https://api.example.test/api/files/${rel}`);
    await expect(stat(join(filesDir, rel))).rejects.toThrow();
    expect((await stat(join(privateDir, rel))).isFile()).toBe(true);

    const locked = await request(app).get(`/api/files/${rel}`);
    expect(locked.status).toBe(403);
    expect(locked.body.error).toBe("This worked solution is locked.");
    expect((await as(student).get(`/api/files/${rel}`)).status).toBe(403);
    const forAdmin = await as(admin).get(`/api/files/${rel}`);
    expect(forAdmin.status).toBe(200);
    expect(forAdmin.headers["content-type"]).toContain("image/svg+xml");
    expect(forAdmin.headers["content-security-policy"]).toContain("sandbox");

    await pool.query("update questions set solution_visible = true where id = $1", [rows[0]!.id]);
    expect((await request(app).get(`/api/files/${rel}`)).status).toBe(200);

    expect((await request(app).get("/api/files/question-images/p1/..%2F..%2Fsecret.svg")).status).toBe(404);
    expect((await request(app).get("/api/files/question-images/p1/other.svg")).status).toBe(404);
  });

  it("deletes a module, then a paper with its questions", async () => {
    expect((await as(admin).delete(`/api/admin/modules/${moduleId}`)).status).toBe(204);
    expect((await as(admin).delete(`/api/admin/modules/${moduleId}`)).status).toBe(404);
    const key = (await request(app).get("/api/papers")).body[0].paperKey;
    expect((await as(admin).delete(`/api/admin/papers/${encodeURIComponent(key)}`)).body).toEqual({ deleted: 1 });
    expect(await counts()).toMatchObject({ papers: 0, questions: 0, images: 0, links: 0 });
  });
});
