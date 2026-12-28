import { Router, type Request, type RequestHandler, type Response } from "express";
import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";

const name = z.string().trim().min(2).max(100);
const phone = z.string().trim().regex(/^\+?[0-9 ]{8,20}$/).transform((p) => p.replace(/ /g, ""));
const optional = z.string().trim().max(300).nullable();
// Only the name is required: many buyers have no known phone number.
export const customerBody = z.strictObject({ name, phone: phone.nullable().default(null), email: z.email().toLowerCase().nullable().default(null), city: optional.default(null), address: optional.default(null) });
export const customerUpdate = z.strictObject({ name, phone: phone.nullable(), email: z.email().toLowerCase().nullable(), city: optional, address: optional }).partial();
export const customerQuery = z.object({ q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1) });

export type CustomerData = z.infer<typeof customerBody>;
export interface CustomerRepository {
  list(q: string | undefined, page: number): Promise<{ items: unknown[]; total: number }>;
  find(id: string): Promise<unknown>;
  create(data: CustomerData): Promise<unknown>;
  update(id: string, data: Partial<CustomerData>): Promise<unknown>;
}

const fields = { id: true, name: true, phone: true, email: true, city: true, address: true, createdAt: true } as const;
const counted = { status: { notIn: ["PENDING" as const, "CANCELLED" as const, "RETURNED" as const] } };

export function createCustomerRepository(db: PrismaClient): CustomerRepository {
  return {
    async list(q, page) {
      const where = q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { city: { contains: q, mode: "insensitive" as const } }] } : {};
      const [rows, total] = await Promise.all([
        db.customer.findMany({ where, select: { ...fields, orders: { where: counted, select: { total: true } } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
        db.customer.count({ where }),
      ]);
      return { items: rows.map(({ orders, ...c }) => ({ ...c, orderCount: orders.length, spent: orders.reduce((n, o) => n + o.total, 0) })), total };
    },
    find: (id) => db.customer.findUnique({ where: { id }, select: { ...fields, orders: { orderBy: { createdAt: "desc" }, select: { number: true, status: true, paymentStatus: true, total: true, createdAt: true, items: { select: { name: true, quantity: true } } } } } }),
    create: (data) => db.customer.create({ data, select: fields }),
    update: (id, data) => db.customer.update({ where: { id }, data, select: fields }),
  };
}

export function createCustomerRoutes(repo: CustomerRepository, guard: RequestHandler[]) {
  return Router()
    .get("/admin/customers", ...guard, async (req: Request, res: Response) => {
      const { q, page } = customerQuery.parse(req.query);
      const result = await repo.list(q, page);
      res.json({ ...result, page, hasMore: page * 20 < result.total });
    })
    .get("/admin/customers/:id", ...guard, async (req: Request, res: Response) => {
      const customer = await repo.find(String(req.params.id));
      if (!customer) throw new AppError(404, "CUSTOMER_NOT_FOUND", "Customer not found");
      res.json(customer);
    })
    .post("/admin/customers", ...guard, async (req: Request, res: Response) => { res.status(201).json(await repo.create(customerBody.parse(req.body))); })
    .patch("/admin/customers/:id", ...guard, async (req: Request, res: Response) => { res.json(await repo.update(String(req.params.id), customerUpdate.parse(req.body))); });
}
