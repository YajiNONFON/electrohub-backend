import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import type { Courier, CourierUpdate, DeliveryState, NewCourier, Parcel, ParcelChange } from "./delivery.types.js";

export interface DeliveryRepository {
  couriers(): Promise<Courier[]>;
  findCourier(id: string): Promise<Courier | null>;
  createCourier(data: NewCourier): Promise<Courier>;
  updateCourier(id: string, data: CourierUpdate): Promise<Courier>;
  deliveries(state: DeliveryState | undefined, page: number): Promise<{ items: unknown[]; total: number }>;
  pickups(): Promise<unknown[]>;
  find(number: number): Promise<Parcel | null>;
  update(current: Parcel, change: ParcelChange): Promise<Parcel>;
}

// Couriers see what they need to deliver, never purchase costs.
const select = {
  number: true, mode: true, status: true, deliveryStatus: true, deliveryNote: true, total: true, paidAmount: true, courierId: true,
  contactName: true, contactPhone: true, deliveryCity: true, deliveryAddress: true, appointment: true,
  customer: { select: { name: true, phone: true } },
  items: { select: { name: true, quantity: true } },
} satisfies Prisma.OrderSelect;

export function createDeliveryRepository(db: PrismaClient): DeliveryRepository {
  return {
    couriers: () => db.courier.findMany({ orderBy: { name: "asc" } }),
    findCourier: (id) => db.courier.findUnique({ where: { id } }),
    createCourier: (data) => db.courier.create({ data }),
    updateCourier: (id, data) => db.courier.update({ where: { id }, data }),
    async deliveries(state, page) {
      const where: Prisma.OrderWhereInput = { mode: { not: "PICKUP" }, status: { notIn: ["CANCELLED", "RETURNED"] }, deliveryStatus: state };
      const [items, total] = await Promise.all([
        db.order.findMany({ where, select, orderBy: { createdAt: "desc" }, skip: (page - 1) * 20, take: 20 }),
        db.order.count({ where }),
      ]);
      return { items, total };
    },
    pickups: () => db.order.findMany({ where: { mode: "PICKUP", status: { notIn: ["PICKED_UP", "CANCELLED", "RETURNED"] } }, select, orderBy: { appointment: "asc" }, take: 100 }),
    find: (number) => db.order.findUnique({ where: { number }, select }),
    async update(current, change) {
      // Guarding on the previous state prevents two people from cashing the same order.
      const { count } = await db.order.updateMany({
        where: { number: current.number, status: current.status as Prisma.OrderWhereInput["status"], deliveryStatus: current.deliveryStatus, paidAmount: current.paidAmount },
        data: change as Prisma.OrderUncheckedUpdateManyInput,
      });
      if (!count) throw new AppError(409, "ORDER_CHANGED", "The order was modified, please reload it");
      return db.order.findUniqueOrThrow({ where: { number: current.number }, select });
    },
  };
}
