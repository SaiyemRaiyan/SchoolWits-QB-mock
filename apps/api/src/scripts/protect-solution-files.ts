/**
 * Once, on the server, for papers saved before solution files were private:
 * moves every file only worked solutions use out of FILES_DIR into
 * PRIVATE_FILES_DIR and points the content (and modules' edited copies) at
 * /api/files. New uploads do this on save. Safe to run again.
 *
 *   npm run build && npm run protect:solution-files
 */
import pg from "pg";

import { loadConfig } from "../config.js";
import { protectSolutionFiles } from "../modules/files/protect.js";

const config = loadConfig();
if (!config.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });

const { rows: papers } = await pool.query<{ id: string; paper_key: string }>("select id, paper_key from papers order by id");
let movedTotal = 0;
for (const paper of papers) {
  const { rows } = await pool.query<{ id: string; content: unknown }>(
    "select id, content from questions where paper_id = $1 order by question_number",
    [paper.id],
  );
  const { contents, moved, swaps } = await protectSolutionFiles(config, rows.map((r) => r.content));
  if (!moved) continue;
  const client = await pool.connect();
  try {
    await client.query("begin");
    for (let i = 0; i < rows.length; i++) {
      await client.query("update questions set content = $2 where id = $1", [rows[i]!.id, JSON.stringify(contents[i])]);
    }
    for (const [from, to] of swaps) {
      await client.query(
        `update module_questions set content_override = replace(content_override::text, $1, $2)::jsonb
          where content_override is not null and strpos(content_override::text, $1) > 0`,
        [from, to],
      );
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
  movedTotal += moved;
  console.log(`${paper.paper_key}: ${moved} file${moved === 1 ? "" : "s"} made private`);
}
console.log(`Done: ${movedTotal} file${movedTotal === 1 ? "" : "s"} across ${papers.length} papers.`);
await pool.end();
