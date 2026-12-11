/**
 * The Express app, without listening: tests drive it.
 */
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";

import type { Config } from "./config.js";
import type { Db } from "./db.js";
import { checkOrigin } from "./http/auth.js";
import { rateLimits } from "./http/rate-limit.js";
import { adminRoutes } from "./modules/admin/routes.js";
import { allowedOrigins, authRoutes } from "./modules/auth/routes.js";
import { configuredProviders } from "./modules/auth/providers/index.js";
import type { Fetch } from "./modules/auth/providers/provider.js";
import { catalogueRoutes } from "./modules/catalogue/routes.js";
import { fileRoutes } from "./modules/files/routes.js";
import { moduleRoutes } from "./modules/modules/routes.js";
import { questionRoutes } from "./modules/questions/routes.js";
import type { Worker } from "./modules/uploads/jobs.js";
import { healthRoutes } from "./routes/health.js";

/** `fetch` is what sign-in providers call; tests pass a stand-in. `worker` reads queued uploads. */
export function createApp(config: Config, db: Db | null, deps: { fetch?: Fetch; worker?: Worker | null } = {}) {
  const app = express();

  // nginx is the one proxy in front: trust it for the client's IP and https.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.CORS_ORIGINS, credentials: true }));
  app.use(checkOrigin(allowedOrigins(config)));

  const limits = rateLimits(config.RATE_LIMIT ? config.RATE_LIMIT === "on" : config.NODE_ENV !== "test");
  app.use("/api", limits.all);
  app.use("/api/auth", limits.auth);
  app.use("/api/questions", limits.search);

  app.use("/api/health", healthRoutes(db));
  app.use("/api/auth", authRoutes(config, db, configuredProviders(config, deps.fetch)));
  app.use("/api/admin", adminRoutes(config, db, deps.worker ?? null));
  app.use("/api/questions", questionRoutes(db));
  app.use("/api/modules", moduleRoutes(db));
  app.use("/api/files", fileRoutes(config, db));
  app.use("/api", catalogueRoutes(db));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err);
    const status = typeof err?.status === "number" ? err.status : 500;
    res.status(status).json({ error: status < 500 ? String(err.message) : "Internal error" });
  };
  app.use(onError);

  return app;
}
