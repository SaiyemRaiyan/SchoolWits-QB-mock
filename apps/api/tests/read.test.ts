/**
 * The public read routes, against a real Postgres (see db.test.ts).
 */
import pg from "pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("read routes", () => {
  const pool = new pg.Pool({ connectionString: url });
  const app = createApp(loadConfig({ NODE_ENV: "test" }), pool);
  const get = (path: string) => request(app).get(path);

  beforeAll(async () => {
    await pool.query("drop schema public cascade; create schema public");
    await migrate(url!, () => {});
    await pool.query(`
      insert into syllabuses (code, title, qualification, sort_order) values
        ('5054', 'Physics', 'O Level', 2), ('4037', 'Additional Mathematics', 'O Level', 1),
        ('0625', 'Physics', 'IGCSE', 1);
      insert into papers (id, subject, subject_code, paper, variant, session, year, label) values
        (1, 'Physics', '5054', '2', '1', 'M/J', '2024', '5054/21/M/J/24'),
        (2, 'Physics', '5054', '2', '2', 'O/N', '2023', '5054/22/O/N/23'),
        (3, 'Add Maths', '4037', '1', '2', 'M/J', '2016', '4037/12/M/J/16');
      insert into questions (id, paper_id, question_number, marks, topics, q_text, content, video_url,
                             solution_visible, video_visible) values
        (10, 1, 2, 6, '{Forces,Motion}', 'A skydiver falls', '{"number": 2}', '', false, false),
        (11, 1, 1, 4, '{Waves}', 'A wave on a rope',
         '{"number": 1, "answer": {"markScheme": [{"answer": "4 m"}], "workedSolution": [{"html": "paid"}]}}',
         'https://youtu.be/x', false, false),
        (12, 2, 1, 5, '{Forces}', 'A crane lifts a load', '{"number": 1}', 'https://youtu.be/y', true, true),
        (13, 3, 1, 3, '{Vectors}', 'Find the vector', '{"number": 1}', '', false, false);
      insert into modules (id, title, premium, price, subject, topics) values
        (5, 'Forces pack', true, 150.50, 'Physics', '{Forces}'),
        (6, 'Empty pack', false, 0, '', '{}');
      insert into module_questions (module_id, question_id, sort_order, content_override) values
        (5, 12, 0, '{"number": 99}'), (5, 10, 1, null);
    `);
  });
  afterAll(() => pool.end());

  it("lists papers with numeric ids and the generated key", async () => {
    const res = await get("/api/papers");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body[0]).toMatchObject({
      pk: 1,
      subject: "Physics",
      subjectCode: "5054",
      paper: "2",
      variant: "1",
      session: "M/J",
      year: "2024",
      paperKey: "physics|5054|2|1|m-j|2024",
      label: "5054/21/M/J/24",
    });
    expect(typeof res.body[0].createdAt).toBe("number");
  });

  it("lists syllabuses in the catalogue's own order", async () => {
    const res = await get("/api/syllabuses");
    expect(res.body.map((s: { code: string }) => s.code)).toEqual(["0625", "4037", "5054"]);
    expect(res.body[1]).toEqual({
      code: "4037",
      title: "Additional Mathematics",
      qualification: "O Level",
      board: "Cambridge",
      sortOrder: 1,
    });
  });

  it("gives the filter values and counts", async () => {
    const res = await get("/api/facets");
    expect(res.body).toEqual({
      subjects: ["Add Maths", "Physics"],
      papers: ["1", "2"],
      variants: ["1", "2"],
      sessions: ["M/J", "O/N"],
      years: ["2024", "2023", "2016"],
      topics: ["Forces", "Motion", "Vectors", "Waves"],
      paperCount: 3,
      questionCount: 4,
    });
  });

  it("gives one subject's topics, and none without a subject", async () => {
    expect((await get("/api/topics?subject=Physics")).body).toEqual(["Forces", "Motion", "Waves"]);
    expect((await get("/api/topics")).body).toEqual([]);
  });

  it("finds questions by every filter at once", async () => {
    const res = await get("/api/questions?subject=Physics&session=M%2FJ&topic=Forces");
    expect(res.body.map((q: { pk: number }) => q.pk)).toEqual([10]);
    expect(res.body[0]).toMatchObject({
      uid: "physics|5054|2|1|m-j|2024::2",
      paperKey: "physics|5054|2|1|m-j|2024",
      id: 2,
      kind: "structured",
      topics: ["Forces", "Motion"],
      topic: "Forces · Motion",
      marks: 6,
      qText: "A skydiver falls",
      content: { number: 2 },
      year: "2024",
    });
  });

  it("searches the text and the topics", async () => {
    const res = await get("/api/questions?text=crane");
    expect(res.body.map((q: { pk: number }) => q.pk)).toEqual([12]);
    const byTopic = await get("/api/questions?subject=Physics&text=waves");
    expect(byTopic.body.map((q: { pk: number }) => q.pk)).toEqual([11]);
  });

  it("returns a paper's questions in question order", async () => {
    const res = await get(`/api/questions?paperKey=${encodeURIComponent("physics|5054|2|1|m-j|2024")}`);
    expect(res.body.map((q: { id: number }) => q.id)).toEqual([1, 2]);
  });

  it("leaves out worked solutions and videos that are not shown", async () => {
    const res = await get(`/api/questions?paperKey=${encodeURIComponent("physics|5054|2|1|m-j|2024")}`);
    expect(res.body[0]).toMatchObject({
      videoUrl: "",
      solutionVisible: false,
      videoVisible: false,
      content: { number: 1, answer: { markScheme: [{ answer: "4 m" }] } },
    });
    expect(JSON.stringify(res.body)).not.toContain("paid");
    expect(JSON.stringify(res.body)).not.toContain("youtu.be/x");
    const shown = await get(`/api/questions?paperKey=${encodeURIComponent("physics|5054|2|2|o-n|2023")}`);
    expect(shown.body[0].videoUrl).toBe("https://youtu.be/y");
  });

  it("returns every question when nothing is filtered", async () => {
    expect((await get("/api/questions")).body).toHaveLength(4);
  });

  it("refuses a filter given twice", async () => {
    expect((await get("/api/questions?subject=a&subject=b")).status).toBe(400);
  });

  it("names the papers with a question on a topic", async () => {
    const res = await get("/api/questions/paper-keys?subject=Physics&topic=Forces");
    expect(res.body).toEqual(["physics|5054|2|1|m-j|2024", "physics|5054|2|2|o-n|2023"]);
    expect((await get("/api/questions/paper-keys?subject=Physics")).status).toBe(400);
  });

  it("lists modules with their questions in module order", async () => {
    const res = await get("/api/modules");
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toMatchObject({
      id: 5,
      price: 150.5,
      premium: true,
      topicLabel: "Forces",
      currency: "৳",
      questionUids: ["physics|5054|2|2|o-n|2023::1", "physics|5054|2|1|m-j|2024::2"],
    });
    expect(res.body[1]).toMatchObject({ id: 6, topicLabel: "Mixed topics", questionUids: [] });
  });

  it("returns one module, or 404", async () => {
    expect((await get("/api/modules/5")).body.title).toBe("Forces pack");
    expect((await get("/api/modules/404")).status).toBe(404);
    expect((await get("/api/modules/abc")).status).toBe(400);
  });

  it("applies a module's own edited copy to its questions", async () => {
    const res = await get("/api/modules/5/questions");
    expect(res.body.map((q: { pk: number; content: unknown; hasOverride: boolean; sortOrder: number }) => [
      q.pk, q.content, q.hasOverride, q.sortOrder,
    ])).toEqual([
      [12, { number: 99 }, true, 0],
      [10, { number: 2 }, false, 1],
    ]);
  });

  it("allows the site's origin to read", async () => {
    const res = await get("/api/papers").set("Origin", "http://localhost:3000");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
  });
});
