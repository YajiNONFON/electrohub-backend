import type { ReportRepository } from "../src/domain/reports/report.repository.js";

export function createFakeReports(): ReportRepository {
  return {
    timeZone: async () => "Africa/Porto-Novo",
    soldOrders: async () => [{ discount: 100, items: [{ productId: "p1", name: "=Headphones", unitPrice: 300, unitCost: null, quantity: 2 }] }],
    costs: async () => [
      { productId: "p1", quantity: 10, unitPrice: 100, transport: 100, customs: 0, other: 0 },
      { productId: "p1", quantity: 10, unitPrice: 200, transport: 0, customs: 100, other: 0 },
    ],
    listPurchases: async () => [],
    findProductId: async (reference) => (reference === "EH-0001" ? "p1" : null),
    addPurchase: async (productId, data) => ({ id: "a1", productId, ...data }),
  };
}
