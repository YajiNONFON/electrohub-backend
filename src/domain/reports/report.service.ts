import { AppError } from "../../shared/errors.js";
import { marginReport, startOfDay, toCsv } from "./report.calc.js";
import type { ReportRepository } from "./report.repository.js";
import { periodQuery, purchaseBody } from "./report.types.js";

export function createReportService(repo: ReportRepository) {
  return {
    async margins(input: unknown) {
      const { from, to, format } = periodQuery.parse(input);
      const zone = await repo.timeZone();
      const next = new Date(`${to}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      const orders = await repo.soldOrders(startOfDay(from, zone), startOfDay(next.toISOString().slice(0, 10), zone));
      const report = { from, to, ...marginReport(orders, await repo.costs()) };
      if (format === "json") return { format, report };
      const csv = toCsv([["Product", "Quantity", "Revenue", "Cost", "Gain", "Margin %"], ...report.products.map((p) => [p.name, p.quantity, p.revenue, p.cost ?? "", p.gain ?? "", p.margin === null ? "" : Math.round(p.margin * 1000) / 10])]);
      return { format, csv };
    },
    purchases: () => repo.listPurchases(),
    async addPurchase(input: unknown) {
      const { reference, ...data } = purchaseBody.parse(input);
      const productId = await repo.findProductId(reference);
      if (!productId) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");
      return repo.addPurchase(productId, data);
    },
  };
}
export type ReportService = ReturnType<typeof createReportService>;
