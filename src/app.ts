import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import type { AuthRepository } from "./domain/auth/auth.repository.js";
import { createAuthRoutes } from "./domain/auth/auth.routes.js";
import { createAuthService } from "./domain/auth/auth.service.js";
import type { VerifyToken } from "./domain/auth/auth.types.js";
import { healthRoutes } from "./domain/health/health.routes.js";
import { errorHandler, notFound } from "./shared/middleware/error-handler.js";

export interface Dependencies { authRepository: AuthRepository; verifyToken: VerifyToken }

export function createApp({ authRepository, verifyToken }: Dependencies) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(",") }));
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1/health", healthRoutes);
  app.use("/api/v1", createAuthRoutes(verifyToken, createAuthService(authRepository)));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
