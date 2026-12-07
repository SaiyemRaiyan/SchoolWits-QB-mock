/**
 * Copies the question bank from Supabase into our database and files folder.
 *
 *   SUPABASE_URL=https://<project>.supabase.co SUPABASE_KEY=sb_publishable_... \
 *     npm run import:supabase
 *
 * Reads only what Supabase serves to anyone (the publishable key, the same one
 * the site ships), so no secret key is needed. Downloads every figure the data
 * links to, rewrites those links to FILES_BASE_URL, then replaces the six
 * tables in one transaction: a failure leaves the database as it was.
 * It replaces everything, so once the site saves to this database (phase 7 of
 * docs/migration-plan.md) running it again would throw away that work. It
 * therefore refuses when the tables already hold papers, unless given
 * --replace:
 *
 *   npm run import:supabase -- --replace
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

import pg from "pg";

import { loadConfig } from "../config.js";

type Row = Record<string, unknown>;

/** The columns copied, per table. Generated columns are left out: Postgres rebuilds them. */
const TABLES: { name: string; order: string; columns: string[]; json?: string[] }[] = [
  { name: "syllabuses", order: "code", columns: ["code", "title", "qualification", "board", "sort_order"] },
  {
    name: "papers",
    order: "id",
    columns: ["id", "subject", "subject_code", "paper", "variant", "session", "year", "label", "created_at"],
  },
  {
    name: "questions",
    order: "id",
    columns: [
      "id", "paper_id", "question_number", "marks", "ref", "q_text",
      "video_id", "video_url", "topics", "kind", "content", "created_at",
    ],
    json: ["content"],
  },
  {
    name: "paper_images",
    order: "id",
    columns: ["id", "paper_id", "filename", "storage_path", "public_url", "byte_size", "content_type", "created_at"],
  },
  {
    name: "modules",
    order: "id",
    columns: ["id", "title", "description", "premium", "price", "currency", "subject", "topics", "created_at"],
  },
  {
    name: "module_questions",
    order: "module_id,question_id",
    columns: ["module_id", "question_id", "sort_order", "content_override"],
    json: ["content_override"],
  },
];

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"]);

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value.replace(/\/+$/, "");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function fetchTable(base: string, key: string, table: string, order: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let offset = 0; ; offset += 1000) {
    const url = `${base}/rest/v1/${table}?select=*&order=${order}&offset=${offset}&limit=1000`;
    const res = await fetch(url, { headers: { apikey: key } });
    if (!res.ok) throw new Error(`${table}: Supabase answered ${res.status}`);
    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

/** A bucket path is safe to put on disk: plain segments only. */
function safePath(path: string): string {
  const decoded = decodeURIComponent(path);
  const plain = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(decoded);
  if (!plain || decoded.split("/").some((s) => s === "." || s === "..")) {
    throw new Error(`Refusing an unsafe file path: ${path}`);
  }
  return decoded;
}

async function main() {
  const config = loadConfig();
  if (!config.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  const base = need("SUPABASE_URL");
  const key = need("SUPABASE_KEY");
  const filesDir = resolve(config.FILES_DIR);
  const filesBase = config.FILES_BASE_URL.replace(/\/+$/, "");

  // Refuse before reading or downloading anything.
  const check = new pg.Client({ connectionString: config.DATABASE_URL });
  await check.connect();
  const existing = await check.query<{ n: number }>("select count(*)::int as n from papers");
  await check.end();
  if (existing.rows[0]!.n > 0 && !process.argv.includes("--replace")) {
    throw new Error(
      `This database already holds ${existing.rows[0]!.n} papers. Copying would replace everything in it, ` +
        "including anything saved here since. Run with --replace if that is what you want.",
    );
  }

  // ---- read ------------------------------------------------------------------
  const data = new Map<string, Row[]>();
  for (const t of TABLES) {
    const rows = await fetchTable(base, key, t.name, t.order);
    data.set(t.name, rows);
    console.log(`read ${t.name}: ${rows.length}`);
  }

  // ---- every file the data links to ----------------------------------------
  const link = new RegExp(
    `${escapeRegExp(base)}/storage/v1/object/public/([A-Za-z0-9._-]+)/([^"\\s\\\\)?#]+)`,
    "g",
  );
  const files = new Map<string, string>(); // Supabase URL -> bucket/path
  for (const rows of data.values()) {
    for (const m of JSON.stringify(rows).matchAll(link)) files.set(m[0], `${m[1]}/${safePath(m[2]!)}`);
  }
  const leftovers = JSON.stringify([...data.values()]).match(/https:\/\/[a-z0-9]+\.supabase\.co[^"\s]*/g) ?? [];
  const unknown = leftovers.filter((u) => !files.has(u));
  if (unknown.length) throw new Error(`Links of a kind this script does not copy: ${unknown.slice(0, 3).join(", ")}`);

  // ---- download --------------------------------------------------------------
  let bytes = 0;
  for (const [url, rel] of files) {
    const target = join(filesDir, rel);
    if (!target.startsWith(`${filesDir}/`)) throw new Error(`Refusing ${rel}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not download ${url}: ${res.status}`);
    const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim();
    if (!IMAGE_TYPES.has(type)) throw new Error(`${url} is ${type || "of no type"}, not an image.`);
    const body = Buffer.from(await res.arrayBuffer());
    await mkdir(dirname(target), { recursive: true });
    await writeFile(`${target}.part`, body, { mode: 0o644 });
    await rename(`${target}.part`, target);
    bytes += body.length;
  }
  console.log(`downloaded ${files.size} files, ${(bytes / 1024).toFixed(0)} KB, into ${filesDir}`);

  // ---- rewrite links ---------------------------------------------------------
  const rewrite = (value: unknown): unknown => {
    if (typeof value === "string") {
      return value.replace(link, (_m, bucket: string, path: string) => `${filesBase}/${bucket}/${safePath(path)}`);
    }
    if (Array.isArray(value)) return value.map(rewrite);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v)]));
    }
    return value;
  };
  for (const [name, rows] of data) data.set(name, rows.map((r) => rewrite(r) as Row));
  // paper_images.storage_path becomes the file's path under FILES_DIR.
  for (const r of data.get("paper_images")!) r.storage_path = `question-images/${safePath(String(r.storage_path))}`;

  // ---- write -----------------------------------------------------------------
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query("begin");
    await client.query(
      "truncate module_questions, modules, paper_images, questions, papers, syllabuses restart identity",
    );
    for (const t of TABLES) {
      const marks = t.columns.map((_, i) => `$${i + 1}`).join(", ");
      const sql = `insert into ${t.name} (${t.columns.join(", ")}) values (${marks})`;
      for (const row of data.get(t.name)!) {
        const values = t.columns.map((c) => (t.json?.includes(c) && row[c] != null ? JSON.stringify(row[c]) : row[c]));
        await client.query(sql, values);
      }
      if (t.columns.includes("id")) {
        await client.query(
          `select setval(pg_get_serial_sequence('${t.name}', 'id'), coalesce(max(id), 1), max(id) is not null) from ${t.name}`,
        );
      }
    }

    // ---- check before keeping it ---------------------------------------------
    for (const t of TABLES) {
      const { rows } = await client.query<{ n: number }>(`select count(*)::int as n from ${t.name}`);
      const want = data.get(t.name)!.length;
      if (rows[0]!.n !== want) throw new Error(`${t.name}: ${rows[0]!.n} rows, expected ${want}`);
    }
    const left = await client.query<{ n: string }>(`select
      (select count(*) from questions where content::text like '%supabase.co%' or video_url like '%supabase.co%')
      + (select count(*) from module_questions where content_override::text like '%supabase.co%')
      + (select count(*) from paper_images where public_url like '%supabase.co%') as n`);
    if (Number(left.rows[0]!.n) !== 0) throw new Error(`${left.rows[0]!.n} rows still link to Supabase.`);
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    await client.end();
  }
  console.log("done: every table matches Supabase, and no link points to Supabase.");
}

main().catch((err: Error) => {
  console.error(`Import failed: ${err.message}`);
  process.exit(1);
});
