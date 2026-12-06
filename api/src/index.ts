import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createPool } from "./db.js";

const config = loadConfig();
const pool = config.DATABASE_URL ? createPool(config.DATABASE_URL) : null;
if (!pool) console.warn("DATABASE_URL is not set: /api/health/db will report it.");

const server = createApp(config, pool).listen(config.PORT, config.HOST, () => {
  console.log(`School Wits API on http://${config.HOST}:${config.PORT} (${config.NODE_ENV})`);
});

// pm2 sends SIGINT on reload: finish requests in flight, then close the pool.
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => {
      void pool?.end().finally(() => process.exit(0));
      if (!pool) process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
