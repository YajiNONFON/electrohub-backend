import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { summarize, type OverviewOrder } from "./overview.calc.js";

const query = z.object({ year: z.coerce.number().int().min(2020).max(2100).optional() });

export interface OverviewRepository {
  timeZone(): Promise<string>;
  soldOrders(from: Date): Promise<OverviewOrder[]>;
  counters(): Promise<{ pending: number; customers: number; activeProducts: number; lowStock: number }>;
  latestOrders(): Promise<unknown[]>;
}

export function createOverviewRepository(db: PrismaClient): OverviewRepository {
  return {
    async timeZone() {
      return (await db.storeSettings.findUnique({ where: { id: 1 } }))?.timezone ?? "Africa/Porto-Novo";
    },
    async soldOrders(from) {
      const rows = await db.order.findMany({
        where: { createdAt: { gte: from }, status: { notIn: ["PENDING", "CANCELLED", "RETURNED"] } },
        select: {
          createdAt: true, discount: true, source: true, channel: true, customerId: true, customer: { select: { name: true } },
          items: { select: { productId: true, name: true, unitPrice: true, quantity: true, product: { select: { subcategory: { select: { category: { select: { name: true } } } } } } } },
        },
      });
      return rows.map(({ customer, items, ...o }) => ({ ...o, customerName: customer.name, items: items.map(({ product, ...i }) => ({ ...i, category: product.subcategory.category.name })) }));
    },
    async counters() {
      const [pending, customers, activeProducts, lowStock] = await Promise.all([
        db.order.count({ where: { status: "PENDING" } }),
        db.customer.count(),
        db.product.count({ where: { active: true } }),
        db.product.count({ where: { active: true, stock: { lte: db.product.fields.alertThreshold } } }),
      ]);
      return { pending, customers, activeProducts, lowStock };
    },
    latestOrders: () => db.order.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { number: true, status: true, total: true, createdAt: true, customer: { select: { name: true } } } }),
  };
}

export function createOverviewRoutes(repo: OverviewRepository, guard: RequestHandler[]) {
  return Router().get("/admin/dashboard/overview", ...guard, async (req: Request, res: Response) => {
    const now = new Date();
    const year = query.parse(req.query).year ?? now.getUTCFullYear();
    // A few extra days cover time zones and the previous week used for growth.
    const from = new Date(Math.min(Date.UTC(year, 0, 1) - 86_400_000, now.getTime() - 15 * 86_400_000));
    const [zone, orders, counters, latestOrders] = await Promise.all([repo.timeZone(), repo.soldOrders(from), repo.counters(), repo.latestOrders()]);
    res.json({ year, ...summarize(orders, year, zone, now), ...counters, latestOrders });
  });
}
