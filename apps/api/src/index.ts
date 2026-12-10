import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db.js";
import { syncAdminEmails } from "./db/admin-emails.js";
import { startWorker } from "./modules/uploads/jobs.js";

const config = loadConfig();
const pool = config.DATABASE_URL ? createPool(config.DATABASE_URL) : null;
if (!pool) console.warn("DATABASE_URL is not set: /api/health/db will report it.");

// A database that is down must not stop the API from answering /api/health.
if (pool) {
  syncAdminEmails(pool, config.ADMIN_EMAILS).catch((err: Error) =>
    console.error("Could not sync ADMIN_EMAILS:", err.message),
  );
}

// Reads queued uploads in the background, one at a time.
const worker = pool && config.UPLOAD_WORKER ? startWorker(pool, config) : null;

const server = createApp(config, pool, { worker }).listen(config.PORT, config.HOST, () => {
  console.log(`School Wits API on http://${config.HOST}:${config.PORT} (${config.NODE_ENV})`);
});

// pm2 sends SIGINT on reload: finish requests in flight, then close the pool.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    worker?.stop();
    server.close(() => {
      void pool?.end().finally(() => process.exit(0));
      if (!pool) process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
