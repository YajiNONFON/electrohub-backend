import type { OrderRepository } from "../src/domain/orders/order.repository.js";
import type { OrderRecord } from "../src/domain/orders/order.types.js";

export function createFakeOrders(): OrderRepository {
  const orders = new Map<number, OrderRecord>();
  let stock = 3;
  return {
    checkoutConfig: async () => ({
      rules: [
        { id: "cod", name: "COD", mode: "COD", payBefore: false, payAfter: true, methodIds: ["momo", "cash"], minOrder: 0, freeFrom: 0, delay: "", active: true },
        { id: "prepaid", name: "Prepaid", mode: "PREPAID", payBefore: true, payAfter: false, methodIds: ["momo"], minOrder: 0, freeFrom: 0, delay: "", active: true },
      ],
      methods: [{ id: "momo", name: "Mobile Money", online: true, active: true }, { id: "cash", name: "Cash", online: false, active: true }],
      zones: [{ name: "Cotonou", fee: 2000 }],
      pickup: null,
    }),
    promoRate: async (code) => (code === "WELCOME" ? 10 : null),
    products: async () => [{ id: "p1", reference: "EH-0001", name: "Headphones", price: 30000, promoPrice: 25000, stock, active: true, unitCost: 15000 }],
    appointmentCount: async () => 0,
    create: async (draft) => {
      const quantity = draft.items[0]!.quantity;
      if (quantity > stock) throw Object.assign(new Error("stock"), { status: 409 });
      stock -= quantity;
      const order: OrderRecord = { number: orders.size + 1, customerId: "id" in draft.customer ? draft.customer.id : "guest", mode: draft.mode, status: "PENDING", total: draft.total, deliveryFee: draft.deliveryFee, paidAmount: 0, items: draft.items };
      orders.set(order.number, order);
      return order;
    },
    find: async (number) => orders.get(number) ?? null,
    list: async () => ({ items: [...orders.values()], total: orders.size }),
    transition: async (order, to) => {
      const next = { ...order, status: to };
      orders.set(order.number, next);
      return next;
    },
    addPayment: async (order, amount) => {
      const next = { ...order, paidAmount: order.paidAmount + amount };
      orders.set(order.number, next);
      return next;
    },
  };
}
