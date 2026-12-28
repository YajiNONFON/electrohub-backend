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
import type { ReportRepository } from "./domain/reports/report.repository.js";
import { createReportRoutes } from "./domain/reports/report.routes.js";
import { createReportService } from "./domain/reports/report.service.js";
import type { DeliveryRepository } from "./domain/deliveries/delivery.repository.js";
import { createDeliveryRoutes } from "./domain/deliveries/delivery.routes.js";
import { createDeliveryService } from "./domain/deliveries/delivery.service.js";
import type { SettingsRepository } from "./domain/settings/settings.repository.js";
import { createSettingsRoutes } from "./domain/settings/settings.routes.js";
import { createSettingsService } from "./domain/settings/settings.service.js";
import type { ContentRepository } from "./domain/content/content.repository.js";
import { createContentRoutes } from "./domain/content/content.routes.js";
import { createContentService } from "./domain/content/content.service.js";
import type { Upload } from "./domain/content/storage.js";
import { createCustomerRoutes, type CustomerRepository } from "./domain/customers/customer.js";
import { createOverviewRoutes, type OverviewRepository } from "./domain/dashboard/overview.js";
import { createStockRoutes, type StockRepository } from "./domain/stock/stock.js";
import { healthRoutes } from "./domain/health/health.routes.js";
import { errorHandler, notFound } from "./shared/middleware/error-handler.js";

export interface Dependencies { authRepository: AuthRepository; verifyToken: VerifyToken; catalogRepository: CatalogRepository; orderRepository: OrderRepository; reportRepository: ReportRepository; deliveryRepository: DeliveryRepository; settingsRepository: SettingsRepository; contentRepository: ContentRepository; upload: Upload; customerRepository: CustomerRepository; stockRepository: StockRepository; overviewRepository: OverviewRepository }

export function createApp({ authRepository, verifyToken, catalogRepository, orderRepository, reportRepository, deliveryRepository, settingsRepository, contentRepository, upload, customerRepository, stockRepository, overviewRepository }: Dependencies) {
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
  app.use("/api/v1", createReportRoutes(createReportService(reportRepository), [authenticate, requirePermission("reports")], [authenticate, requirePermission("stock")]));
  app.use("/api/v1", createDeliveryRoutes(createDeliveryService(deliveryRepository), [authenticate, requirePermission("deliveries")]));
  app.use("/api/v1", createSettingsRoutes(createSettingsService(settingsRepository), [authenticate, requirePermission("settings")], [authenticate, requirePermission("promotions")]));
  app.use("/api/v1", createContentRoutes(createContentService(contentRepository, upload), [authenticate, requirePermission("promotions")], [authenticate, requirePermission("products")]));
  app.use("/api/v1", createCustomerRoutes(customerRepository, [authenticate, requirePermission("customers")]));
  app.use("/api/v1", createStockRoutes(stockRepository, [authenticate, requirePermission("stock")]));
  app.use("/api/v1", createOverviewRoutes(overviewRepository, [authenticate, requirePermission("reports")]));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
