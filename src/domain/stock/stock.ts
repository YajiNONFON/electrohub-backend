import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";

// Every manual change needs a reason, so the history stays explainable.
export const adjustmentBody = z.strictObject({
  reference: z.string().max(20),
  quantity: z.number().int().min(-100_000).max(100_000).refine((n) => n !== 0, "Quantity cannot be zero"),
  note: z.string().trim().min(3).max(300),
});
export const movementQuery = z.object({ reference: z.string().max(20).optional(), page: z.coerce.number().int().min(1).default(1) });

export interface StockRepository {
  adjust(reference: string, quantity: number, note: string): Promise<{ reference: string; stock: number } | null>;
  movements(reference: string | undefined, page: number): Promise<{ items: unknown[]; total: number }>;
  alerts(): Promise<unknown[]>;
}

export function createStockRepository(db: PrismaClient): StockRepository {
  return {
    adjust: (reference, quantity, note) =>
      db.$transaction(async (tx) => {
        // The condition refuses any removal that would make the stock negative.
        const { count } = await tx.product.updateMany({ where: { reference, stock: { gte: Math.max(0, -quantity) } }, data: { stock: { increment: quantity } } });
        if (!count) return null;
        const product = await tx.product.findUniqueOrThrow({ where: { reference }, select: { id: true, reference: true, stock: true } });
        await tx.stockMovement.create({ data: { productId: product.id, quantity, reason: "ADJUSTMENT", note } });
        return { reference: product.reference, stock: product.stock };
      }),
    async movements(reference, page) {
      const where = reference ? { product: { reference } } : {};
      const [items, total] = await Promise.all([
        db.stockMovement.findMany({ where, include: { product: { select: { reference: true, name: true } } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 30, take: 30 }),
        db.stockMovement.count({ where }),
      ]);
      return { items, total };
    },
    alerts: () => db.product.findMany({ where: { active: true, stock: { lte: db.product.fields.alertThreshold } }, select: { reference: true, name: true, stock: true, alertThreshold: true, images: true }, orderBy: { stock: "asc" } }),
  };
}

export function createStockRoutes(repo: StockRepository, guard: RequestHandler[]) {
  return Router()
    .post("/admin/stock/adjustments", ...guard, async (req: Request, res: Response) => {
      const { reference, quantity, note } = adjustmentBody.parse(req.body);
      const result = await repo.adjust(reference, quantity, note);
      if (!result) throw new AppError(409, "STOCK_NOT_ADJUSTED", "Unknown product or not enough stock");
      res.status(201).json(result);
    })
    .get("/admin/stock/movements", ...guard, async (req: Request, res: Response) => {
      const { reference, page } = movementQuery.parse(req.query);
      const result = await repo.movements(reference, page);
      res.json({ ...result, page, hasMore: page * 30 < result.total });
    })
    .get("/admin/stock/alerts", ...guard, async (_req: Request, res: Response) => { res.json(await repo.alerts()); });
}
