import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import type { AuthRepository } from "./domain/auth/auth.repository.js";
import { createGuards } from "./domain/auth/auth.middleware.js";
import { createAuthRoutes } from "./domain/auth/auth.routes.js";
import { createAuthService } from "./domain/auth/auth.service.js";
import type { VerifyToken } from "./domain/auth/auth.types.js";
import type { CatalogRepository } from "./domain/catalog/catalog.repository.js";
import { createCatalogRoutes } from "./domain/catalog/catalog.routes.js";
import { createCatalogService } from "./domain/catalog/catalog.service.js";
import type { OrderRepository } from "./domain/orders/order.repository.js";
import { createOrderRoutes } from "./domain/orders/order.routes.js";
import { createOrderService } from "./domain/orders/order.service.js";
import { healthRoutes } from "./domain/health/health.routes.js";
import { errorHandler, notFound } from "./shared/middleware/error-handler.js";

export interface Dependencies { authRepository: AuthRepository; verifyToken: VerifyToken; catalogRepository: CatalogRepository; orderRepository: OrderRepository }

export function createApp({ authRepository, verifyToken, catalogRepository, orderRepository }: Dependencies) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS.split(",") }));
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1/health", healthRoutes);
  const authService = createAuthService(authRepository);
  const { authenticate, requirePermission } = createGuards(verifyToken, authService);
  app.use("/api/v1", createAuthRoutes(verifyToken, authService));
  app.use("/api/v1", createCatalogRoutes(createCatalogService(catalogRepository), [authenticate, requirePermission("products")]));
  app.use("/api/v1", createOrderRoutes(createOrderService(orderRepository), authenticate, [authenticate, requirePermission("orders")]));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
