import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { healthRoutes } from "./domain/health/health.routes.js";
import { errorHandler, notFound } from "./shared/middleware/error-handler.js";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(",") }));
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1/health", healthRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
