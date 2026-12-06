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
