/**
 * Settings, read once from the environment and checked. A missing or wrong
 * value stops the process at start, not on the first request that needs it.
 */
import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  // Behind nginx the API listens on localhost only.
  HOST: z.string().default("127.0.0.1"),
  DATABASE_URL: z.string().min(1).optional(),
  // Who gets the admin role on sign-in. The admin_emails table mirrors it.
  ADMIN_EMAILS: z
    .string()
    .default("")
    .transform((s) => s.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))
    .pipe(z.array(z.email())),
  // Uploaded files live here on disk; nginx serves the folder at FILES_BASE_URL.
  FILES_DIR: z.string().default("/var/lib/schoolwits/files"),
  FILES_BASE_URL: z.url().default("https://backend.schoolwits.com/files"),
  // Files only worked solutions use: never served by nginx, only through
  // /api/files, which checks the solution is shown. Never inside FILES_DIR.
  PRIVATE_FILES_DIR: z.string().default("/var/lib/schoolwits/private"),
  // Upload folders wait here until read and saved, then are deleted. Never
  // inside FILES_DIR: nginx must not serve them.
  INBOX_DIR: z.string().default("/var/lib/schoolwits/inbox"),
  // Draws TikZ diagrams. Installed per user, so pm2's PATH may not have it.
  TECTONIC_BIN: z.string().default(`${process.env.HOME ?? ""}/.local/bin/tectonic`),
  // Read queued uploads in this process. Off in tests, which run jobs directly.
  UPLOAD_WORKER: z
    .enum(["on", "off"])
    .default("on")
    .transform((v) => v === "on"),
  // Requests per visitor (src/http/rate-limit.ts). On unless set to off;
  // tests run without it unless they ask.
  RATE_LIMIT: z.enum(["on", "off"]).optional(),
  // The API's own public address: sign-in redirects come back to it.
  PUBLIC_URL: z.url().default("https://backend.schoolwits.com"),
  // Where a sign-in returns to when the page did not say.
  SITE_URL: z.url().default("https://schoolwits.com"),
  SESSION_DAYS: z.coerce.number().int().positive().max(365).default(30),
  // Google sign-in. Without both, the provider is simply not offered.
  GOOGLE_CLIENT_ID: z.string().optional().transform((s) => s?.trim() || undefined),
  GOOGLE_CLIENT_SECRET: z.string().optional().transform((s) => s?.trim() || undefined),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((s) => s.split(",").map((o) => o.trim()).filter(Boolean)),
});

export type Config = z.infer<typeof Env>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = Env.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Bad environment: ${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
