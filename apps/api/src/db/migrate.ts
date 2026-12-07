/**
 * Applies apps/api/migrations/*.sql in name order, each once, each in a
 * transaction. Run by ops/deploy.sh before every reload: `npm run migrate`.
 *
 * An applied migration is never edited: its checksum is stored, and a changed
 * file stops the run. Fix forward with a new file instead.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import pg from "pg";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../../migrations");
// Any fixed number: two deploys at once must not both migrate.
const LOCK = 7_350_001;

export async function migrate(connectionString: string, log = console.log): Promise<string[]> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK]);
    await client.query(`create table if not exists schema_migrations (
      name text primary key,
      checksum text not null,
      applied_at timestamptz not null default now()
    )`);
    const done = new Map(
      (await client.query<{ name: string; checksum: string }>("select name, checksum from schema_migrations")).rows.map(
        (r) => [r.name, r.checksum],
      ),
    );

    const files = (await readdir(DIR)).filter((f) => /^\d{4}_[\w-]+\.sql$/.test(f)).sort();
    for (const name of files) {
      const sql = await readFile(join(DIR, name), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const before = done.get(name);
      if (before) {
        if (before !== checksum) throw new Error(`${name} was changed after it was applied. Add a new migration instead.`);
        continue;
      }
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations (name, checksum) values ($1, $2)", [name, checksum]);
        await client.query("commit");
      } catch (err) {
        await client.query("rollback");
        throw new Error(`${name} failed: ${(err as Error).message}`);
      }
      applied.push(name);
      log(`    applied ${name}`);
    }
    if (!applied.length) log("    nothing to apply");
    return applied;
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK]).catch(() => {});
    await client.end();
  }
}

// `node dist/db/migrate.js`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  migrate(url).catch((err: Error) => {
    console.error(err.message);
    process.exit(1);
  });
}
