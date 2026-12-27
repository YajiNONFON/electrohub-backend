import type { PrismaClient } from "../../generated/prisma/client.js";
import type { CostRow, NewPurchase, SoldOrder } from "./report.types.js";

export interface ReportRepository {
  timeZone(): Promise<string>;
  soldOrders(from: Date, before: Date): Promise<SoldOrder[]>;
  costs(): Promise<CostRow[]>;
  listPurchases(): Promise<unknown[]>;
  findProductId(reference: string): Promise<string | null>;
  addPurchase(productId: string, data: Omit<NewPurchase, "reference">): Promise<unknown>;
}

export function createReportRepository(db: PrismaClient): ReportRepository {
  return {
    async timeZone() {
      return (await db.storeSettings.findUnique({ where: { id: 1 } }))?.timezone ?? "Africa/Porto-Novo";
    },
    soldOrders: (from, before) =>
      db.order.findMany({
        where: { createdAt: { gte: from, lt: before }, status: { notIn: ["PENDING", "CANCELLED", "RETURNED"] } },
        select: { discount: true, items: { select: { productId: true, name: true, unitPrice: true, unitCost: true, quantity: true } } },
      }),
    costs: () => db.purchase.findMany({ select: { productId: true, quantity: true, unitPrice: true, transport: true, customs: true, other: true } }),
    listPurchases: () => db.purchase.findMany({ orderBy: { date: "desc" }, take: 200, include: { product: { select: { reference: true, name: true } } } }),
    async findProductId(reference) {
      return (await db.product.findUnique({ where: { reference }, select: { id: true } }))?.id ?? null;
    },
    addPurchase: (productId, { date, ...data }) =>
      db.$transaction(async (tx) => {
        const purchase = await tx.purchase.create({ data: { ...data, productId, date: new Date(date) } });
        // Bought goods enter the stock in the same transaction.
        await tx.product.update({ where: { id: productId }, data: { stock: { increment: data.quantity } } });
        await tx.stockMovement.create({ data: { productId, quantity: data.quantity, reason: "PURCHASE" } });
        return purchase;
      }),
  };
}
