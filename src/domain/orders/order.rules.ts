import { AppError } from "../../shared/errors.js";
import type { CheckoutConfig, Mode, OrderStatus, Rule } from "./order.types.js";

const fail = (code: string, message: string) => new AppError(400, code, message);

export function price(lines: { unitPrice: number; quantity: number }[], rule: Rule, zoneFee: number, promoRate: number, payNow: boolean) {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  if (subtotal < rule.minOrder) throw fail("BELOW_MINIMUM", `Minimum order for this option is ${rule.minOrder}`);
  const discount = Math.round((subtotal * promoRate) / 100);
  const deliveryFee = rule.mode === "PICKUP" || (rule.freeFrom > 0 && subtotal >= rule.freeFrom) ? 0 : zoneFee;
  const total = subtotal - discount + deliveryFee;
  if (payNow && !rule.payBefore && rule.mode !== "COD") throw fail("PAYMENT_TIMING", "Payment in advance is not available for this option");
  // Cash on delivery still requires the delivery fee in advance.
  const dueNow = rule.mode === "COD" ? deliveryFee : rule.mode === "PREPAID" || payNow || !rule.payAfter ? total : 0;
  return { subtotal, discount, deliveryFee, total, dueNow };
}

export function checkAppointment(at: Date, pickup: NonNullable<CheckoutConfig["pickup"]>, now = new Date()) {
  if (at <= now) throw fail("INVALID_APPOINTMENT", "The appointment must be in the future");
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("fr-FR", { timeZone: pickup.timezone, weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const time = `${parts.hour}:${parts.minute}`;
  const day = parts.weekday!;
  if (!pickup.days.some((d) => d.toLowerCase() === day) || time < pickup.from || time > pickup.to) {
    throw fail("INVALID_APPOINTMENT", "The shop is closed at that time");
  }
}

export function nextStatuses(status: OrderStatus, mode: Mode): OrderStatus[] {
  const shipping: OrderStatus = mode === "PICKUP" ? "READY_FOR_PICKUP" : "SHIPPED";
  const map: Record<OrderStatus, OrderStatus[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PREPARING", "CANCELLED"],
    PREPARING: [shipping, "CANCELLED"],
    SHIPPED: ["DELIVERED", "RETURNED", "CANCELLED"],
    READY_FOR_PICKUP: ["PICKED_UP", "CANCELLED"],
    DELIVERED: ["RETURNED"],
    PICKED_UP: ["RETURNED"],
    CANCELLED: [],
    RETURNED: [],
  };
  return map[status];
}

/** Amount that must already be paid before an order may reach a status. */
export function requiredPayment(status: OrderStatus, order: { mode: Mode; total: number; deliveryFee: number }) {
  if (status === "DELIVERED" || status === "PICKED_UP") return order.total;
  if (status === "CANCELLED" || status === "RETURNED") return 0;
  return order.mode === "PREPAID" ? order.total : order.mode === "COD" ? order.deliveryFee : 0;
}
