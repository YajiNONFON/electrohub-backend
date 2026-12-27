import type { PrismaClient } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import type { CheckoutConfig, OrderDraft, OrderQuery, OrderRecord, OrderStatus, StockProduct } from "./order.types.js";

export interface OrderRepository {
  checkoutConfig(): Promise<CheckoutConfig>;
  promoRate(code: string): Promise<number | null>;
  products(references: string[]): Promise<StockProduct[]>;
  appointmentCount(at: Date): Promise<number>;
  create(draft: OrderDraft): Promise<OrderRecord>;
  find(number: number): Promise<OrderRecord | null>;
  list(query: OrderQuery): Promise<{ items: unknown[]; total: number }>;
  transition(order: OrderRecord, to: OrderStatus, restock: boolean): Promise<OrderRecord>;
  addPayment(order: OrderRecord, amount: number): Promise<OrderRecord>;
}

const include = { items: true } as const;
const conflict = () => new AppError(409, "ORDER_CHANGED", "The order was modified, please reload it");

export function createOrderRepository(db: PrismaClient): OrderRepository {
  const find = (number: number) => db.order.findUnique({ where: { number }, include });
  return {
    async checkoutConfig() {
      const [rules, methods, zones, store] = await Promise.all([
        db.salesRule.findMany({ where: { active: true } }),
        db.paymentMethod.findMany({ where: { active: true } }),
        db.zone.findMany({ select: { name: true, fee: true } }),
        db.storeSettings.findUnique({ where: { id: 1 } }),
      ]);
      const pickup = store && { days: store.pickupDays, from: store.pickupFrom, to: store.pickupTo, capacity: store.pickupCapacity, timezone: store.timezone };
      return { rules, methods, zones, pickup };
    },
    async promoRate(code) {
      const promo = await db.promotion.findFirst({ where: { code, active: true, endsAt: { gte: new Date() } } });
      return promo?.rate ?? null;
    },
    async products(references) {
      const rows = await db.product.findMany({ where: { reference: { in: references } }, include: { purchases: true } });
      return rows.map(({ purchases, ...p }) => {
        const quantity = purchases.reduce((n, x) => n + x.quantity, 0);
        const spent = purchases.reduce((n, x) => n + x.quantity * x.unitPrice + x.transport + x.customs + x.other, 0);
        return { ...p, unitCost: quantity ? Math.round(spent / quantity) : null };
      });
    },
    appointmentCount: (at) => db.order.count({ where: { appointment: at, status: { notIn: ["CANCELLED", "RETURNED"] } } }),
    create: ({ customer, items, ...data }) =>
      db.$transaction(async (tx) => {
        // The conditional update makes overselling impossible, even with concurrent orders.
        for (const item of items) {
          const { count } = await tx.product.updateMany({ where: { id: item.productId, active: true, stock: { gte: item.quantity } }, data: { stock: { decrement: item.quantity } } });
          if (!count) throw new AppError(409, "OUT_OF_STOCK", `Not enough stock for ${item.name}`);
        }
        const customerId = "id" in customer ? customer.id : (await tx.customer.create({ data: customer })).id;
        const order = await tx.order.create({
          data: { ...data, customerId, deliveryStatus: data.mode === "PICKUP" ? null : "UNASSIGNED", items: { create: items } },
          include,
        });
        await tx.stockMovement.createMany({ data: items.map((i) => ({ productId: i.productId, quantity: -i.quantity, reason: "SALE" as const, note: `Order ${order.number}` })) });
        return order;
      }),
    find,
    async list({ status, q, page }) {
      const where = { status, ...(q ? { OR: [{ customer: { name: { contains: q, mode: "insensitive" as const } } }, { contactName: { contains: q, mode: "insensitive" as const } }, ...(/^\d{1,9}$/.test(q) ? [{ number: Number(q) }] : [])] } : {}) };
      const [items, total] = await Promise.all([
        db.order.findMany({ where, include: { items: true, customer: { select: { id: true, name: true, phone: true } } }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
        db.order.count({ where }),
      ]);
      return { items, total };
    },
    transition: (order, to, restock) =>
      db.$transaction(async (tx) => {
        // Guarding on the previous status prevents a double restock.
        const { count } = await tx.order.updateMany({ where: { number: order.number, status: order.status }, data: { status: to, ...(to === "SHIPPED" && { deliveryStatus: "IN_TRANSIT" }), ...(to === "DELIVERED" && { deliveryStatus: "DELIVERED" }) } });
        if (!count) throw conflict();
        if (restock) {
          for (const item of order.items) {
            await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
            await tx.stockMovement.create({ data: { productId: item.productId, quantity: item.quantity, reason: to === "RETURNED" ? "RETURN" : "CANCELLATION", note: `Order ${order.number}` } });
          }
        }
        return (await tx.order.findUniqueOrThrow({ where: { number: order.number }, include }));
      }),
    async addPayment(order, amount) {
      const paid = order.paidAmount + amount;
      const paymentStatus = paid >= order.total ? "PAID" : order.mode === "COD" && paid >= order.deliveryFee ? "FEE_PAID" : "UNPAID";
      const { count } = await db.order.updateMany({ where: { number: order.number, paidAmount: order.paidAmount }, data: { paidAmount: paid, paymentStatus } });
      if (!count) throw conflict();
      return (await find(order.number))!;
    },
  };
}
