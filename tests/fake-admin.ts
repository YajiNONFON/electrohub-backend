import type { CustomerRepository } from "../src/domain/customers/customer.js";
import type { OverviewRepository } from "../src/domain/dashboard/overview.js";
import type { StockRepository } from "../src/domain/stock/stock.js";

export function createFakeAdmin() {
  const customerRepository: CustomerRepository = { list: async () => ({ items: [], total: 0 }), find: async () => null, create: async (data) => data, update: async (_id, data) => data };
  const stockRepository: StockRepository = {
    adjust: async (reference, quantity) => (3 + quantity < 0 ? null : { reference, stock: 3 + quantity }),
    movements: async () => ({ items: [], total: 0 }),
    alerts: async () => [],
  };
  const overviewRepository: OverviewRepository = { timeZone: async () => "Africa/Porto-Novo", soldOrders: async () => [], counters: async () => ({ pending: 1, customers: 2, activeProducts: 3, lowStock: 0 }), latestOrders: async () => [] };
  return { customerRepository, stockRepository, overviewRepository };
}
