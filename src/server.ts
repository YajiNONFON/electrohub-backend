import { createApp } from "./app.js";
import { env, required } from "./config/env.js";
import { createAuthRepository } from "./domain/auth/auth.repository.js";
import { createCatalogRepository } from "./domain/catalog/catalog.repository.js";
import { createOrderRepository } from "./domain/orders/order.repository.js";
import { createReportRepository } from "./domain/reports/report.repository.js";
import { createDeliveryRepository } from "./domain/deliveries/delivery.repository.js";
import { createSettingsRepository } from "./domain/settings/settings.repository.js";
import { createContentRepository } from "./domain/content/content.repository.js";
import { createCloudinaryUpload } from "./domain/content/storage.js";
import { createCustomerRepository } from "./domain/customers/customer.js";
import { createOverviewRepository } from "./domain/dashboard/overview.js";
import { createStockRepository } from "./domain/stock/stock.js";
import { createSupabaseVerifier } from "./domain/auth/supabase-verifier.js";
import { createDatabase } from "./shared/database.js";

const db = createDatabase(required("DATABASE_URL"));
const app = createApp({
  authRepository: createAuthRepository(db),
  catalogRepository: createCatalogRepository(db),
  orderRepository: createOrderRepository(db),
  reportRepository: createReportRepository(db),
  deliveryRepository: createDeliveryRepository(db),
  settingsRepository: createSettingsRepository(db),
  contentRepository: createContentRepository(db),
  customerRepository: createCustomerRepository(db),
  stockRepository: createStockRepository(db),
  overviewRepository: createOverviewRepository(db),
  upload: createCloudinaryUpload({ cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, apiSecret: env.CLOUDINARY_API_SECRET }),
  verifyToken: createSupabaseVerifier(required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY")),
});

app.listen(env.PORT, () => console.log(`API listening on port ${env.PORT}`));
