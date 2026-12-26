import type { z } from "zod";
import { AppError } from "../../shared/errors.js";
import type { OrderRepository } from "./order.repository.js";
import { checkAppointment, nextStatuses, price, requiredPayment } from "./order.rules.js";
import { manualOrder, orderQuery, paymentBody, siteOrder, statusBody, type OrderDraft, type OrderRecord, type OrderStatus } from "./order.types.js";

type Common = z.infer<typeof siteOrder> | z.infer<typeof manualOrder>;
const fail = (code: string, message: string) => new AppError(400, code, message);

export function createOrderService(repo: OrderRepository) {
  async function place(input: Common, who: Pick<OrderDraft, "customer" | "source" | "channel" | "contactName" | "contactPhone">) {
    const config = await repo.checkoutConfig();
    const rule = config.rules.find((r) => r.id === input.ruleId);
    if (!rule) throw fail("UNKNOWN_RULE", "This delivery option is not available");
    const method = config.methods.find((m) => m.id === input.paymentMethodId && rule.methodIds.includes(m.id));
    if (!method) throw fail("PAYMENT_METHOD", "This payment method is not accepted for this option");

    const wanted = new Map<string, number>();
    for (const i of input.items) wanted.set(i.reference, (wanted.get(i.reference) ?? 0) + i.quantity);
    const products = await repo.products([...wanted.keys()]);
    const items = [...wanted].map(([reference, quantity]) => {
      const p = products.find((x) => x.reference === reference && x.active);
      if (!p) throw fail("UNKNOWN_PRODUCT", `Unknown product ${reference}`);
      return { productId: p.id, name: p.name, unitPrice: p.promoPrice ?? p.price, unitCost: p.unitCost, quantity };
    });

    let fee = 0;
    let appointment: Date | null = null;
    if (rule.mode === "PICKUP") {
      if (!input.appointment || !config.pickup) throw fail("INVALID_APPOINTMENT", "Choose a pickup appointment");
      appointment = new Date(input.appointment);
      checkAppointment(appointment, config.pickup);
      if ((await repo.appointmentCount(appointment)) >= config.pickup.capacity) throw new AppError(409, "SLOT_FULL", "This time slot is full");
    } else {
      const zone = config.zones.find((z) => z.name === input.zone);
      if (!zone || !input.address) throw fail("DELIVERY_ADDRESS", "A delivery zone and address are required");
      fee = zone.fee;
    }

    let rate = 0;
    if (input.promoCode) {
      const found = await repo.promoRate(input.promoCode);
      if (found === null) throw fail("INVALID_PROMO_CODE", "This promo code is not valid");
      rate = found;
    }
    const amounts = price(items, rule, fee, rate, input.payNow);
    // A buyer on the website can only pay in advance with an online method.
    if (who.source === "SITE" && amounts.dueNow > 0 && !method.online) throw fail("PAYMENT_METHOD", "Choose an online payment method");

    const order = await repo.create({
      ...who, items, appointment, mode: rule.mode, paymentMethod: method.name,
      discount: amounts.discount, deliveryFee: amounts.deliveryFee, total: amounts.total,
      deliveryCity: rule.mode === "PICKUP" ? null : input.zone!, deliveryAddress: rule.mode === "PICKUP" ? null : input.address!,
    });
    return { number: order.number, status: order.status, total: order.total, deliveryFee: order.deliveryFee, discount: amounts.discount, dueNow: amounts.dueNow };
  }

  async function find(number: number) {
    const order = Number.isSafeInteger(number) && number > 0 ? await repo.find(number) : null;
    if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    return order;
  }

  function move(order: OrderRecord, to: OrderStatus) {
    if (!nextStatuses(order.status, order.mode).includes(to)) throw new AppError(409, "INVALID_TRANSITION", `An order cannot go from ${order.status} to ${to}`);
    if (order.paidAmount < requiredPayment(to, order)) throw new AppError(409, "PAYMENT_REQUIRED", "The required payment has not been recorded");
    return repo.transition(order, to, to === "CANCELLED" || to === "RETURNED");
  }

  return {
    async options() {
      const { rules, methods, zones, pickup } = await repo.checkoutConfig();
      return { rules, methods, zones, pickup };
    },
    async placeSite(input: unknown, customerId: string | null) {
      const data = siteOrder.parse(input);
      // A guest gets a new record without a phone: the number stays on the order only.
      const customer = customerId ? { id: customerId } : { name: data.contact.name, phone: null, city: data.zone ?? null };
      return place(data, { customer, source: "SITE", channel: null, contactName: data.contact.name, contactPhone: data.contact.phone });
    },
    async placeManual(input: unknown) {
      const data = manualOrder.parse(input);
      const customer = data.customerId ? { id: data.customerId } : { name: data.newCustomer!.name, phone: data.newCustomer!.phone ?? null, city: data.newCustomer!.city ?? null };
      return place(data, { customer, source: "DASHBOARD", channel: data.channel, contactName: data.newCustomer?.name ?? null, contactPhone: data.newCustomer?.phone ?? null });
    },
    async list(input: unknown) {
      const query = orderQuery.parse(input);
      const result = await repo.list(query);
      return { ...result, page: query.page, hasMore: query.page * 20 < result.total };
    },
    get: find,
    async setStatus(number: number, input: unknown) {
      return move(await find(number), statusBody.parse(input).status);
    },
    async recordPayment(number: number, input: unknown) {
      const { amount } = paymentBody.parse(input);
      const order = await find(number);
      if (order.status === "CANCELLED" || order.status === "RETURNED" || order.paidAmount + amount > order.total) throw fail("INVALID_PAYMENT", "This payment cannot be recorded");
      return repo.addPayment(order, amount);
    },
    async cancelOwn(number: number, customerId: string) {
      const order = await find(number);
      // Same answer for someone else's order, so numbers cannot be probed.
      if (order.customerId !== customerId) throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
      if (order.status !== "PENDING" && order.status !== "CONFIRMED") throw new AppError(409, "INVALID_TRANSITION", "Please contact the store to cancel this order");
      // Refunds need a person: paid orders are cancelled by the store.
      if (order.paidAmount > 0) throw new AppError(409, "ALREADY_PAID", "Please contact the store to cancel a paid order");
      await move(order, "CANCELLED");
    },
  };
}
export type OrderService = ReturnType<typeof createOrderService>;
