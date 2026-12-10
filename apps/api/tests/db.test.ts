/**
 * Against a real Postgres. Runs when TEST_DATABASE_URL names a database it may
 * empty: GitHub Actions starts one; locally, point it at a scratch database.
 */
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { syncAdminEmails } from "../src/db/admin-emails.js";
import { migrate } from "../src/db/migrate.js";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("database", () => {
  const pool = new pg.Pool({ connectionString: url });

  beforeAll(async () => {
    await pool.query("drop schema public cascade; create schema public");
  });
  afterAll(() => pool.end());

  it("applies every migration once, then nothing", async () => {
    const first = await migrate(url!, () => {});
    expect(first).toEqual(expect.arrayContaining(["0001_init.sql", "0002_auth.sql"]));
    expect(await migrate(url!, () => {})).toEqual([]);
  });

  it("has every table the site and sign-in use", async () => {
    const { rows } = await pool.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' order by 1",
    );
    expect(rows.map((r) => r.tablename)).toEqual([
      "admin_emails", "module_questions", "modules", "paper_images", "papers", "questions",
      "schema_migrations", "sessions", "syllabuses", "upload_jobs", "user_identities", "user_roles", "users",
    ]);
  });

  it("keeps ids from the import, builds the key and the search text", async () => {
    await pool.query(`insert into papers (id, subject, subject_code, paper, variant, session, year, label)
      values (42, 'Physics', '5054', '1', '1', 'O/N', '2025', '5054/11/O/N/25')`);
    await pool.query(`insert into questions (id, paper_id, question_number, topics, q_text)
      values (900, 42, 1, '{Forces,Motion}', 'A skydiver falls')`);
    const paper = await pool.query("select paper_key from papers where id = 42");
    expect(paper.rows[0].paper_key).toBe("physics|5054|1|1|o-n|2025");
    const found = await pool.query(
      "select id from questions where search_vector @@ plainto_tsquery('simple', 'skydiver forces')",
    );
    expect(found.rows.map((r) => Number(r.id))).toEqual([900]);
  });

  it("keeps two syllabuses with one subject name apart", async () => {
    await pool.query(`insert into papers (subject, subject_code, paper, variant, session, year, label)
      values ('Physics', '0625', '1', '1', 'O/N', '2025', '0625/11/O/N/25')`);
    const { rows } = await pool.query("select count(*)::int as n from papers where subject = 'Physics'");
    expect(rows[0].n).toBe(2);
  });

  it("removes a paper's questions with it", async () => {
    await pool.query("delete from papers where id = 42");
    const { rows } = await pool.query("select count(*)::int as n from questions where paper_id = 42");
    expect(rows[0].n).toBe(0);
  });

  it("makes admin_emails match ADMIN_EMAILS", async () => {
    await syncAdminEmails(pool, ["a@example.com", "b@example.com"]);
    await syncAdminEmails(pool, ["b@example.com", "c@example.com"]);
    const { rows } = await pool.query("select email from admin_emails order by 1");
    expect(rows.map((r) => r.email)).toEqual(["b@example.com", "c@example.com"]);
  });
});
