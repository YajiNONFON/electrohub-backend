import { z } from "zod";

export const STATUSES = ["PENDING", "CONFIRMED", "PREPARING", "SHIPPED", "READY_FOR_PICKUP", "DELIVERED", "PICKED_UP", "CANCELLED", "RETURNED"] as const;
export type OrderStatus = (typeof STATUSES)[number];
export type Mode = "COD" | "PREPAID" | "PICKUP";

const phone = z.string().trim().regex(/^\+?[0-9 ]{8,20}$/).transform((p) => p.replace(/ /g, ""));
const name = z.string().trim().min(2).max(100);

// Prices are never accepted from the client: only references and quantities.
const base = {
  items: z.array(z.strictObject({ reference: z.string().max(20), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
  ruleId: z.string().max(40),
  paymentMethodId: z.string().max(40),
  payNow: z.boolean().default(false),
  zone: z.string().max(100).optional(),
  address: z.string().trim().max(300).optional(),
  appointment: z.iso.datetime({ offset: true }).optional(),
  promoCode: z.string().trim().toUpperCase().max(30).optional(),
};
export const siteOrder = z.strictObject({ ...base, contact: z.strictObject({ name, phone }) });
export const manualOrder = z
  .strictObject({ ...base, customerId: z.string().max(40).optional(), newCustomer: z.strictObject({ name, phone: phone.optional(), city: z.string().max(100).optional() }).optional(), channel: z.string().trim().min(1).max(30) })
  .refine((o) => Boolean(o.customerId) !== Boolean(o.newCustomer), { message: "Provide either customerId or newCustomer", path: ["customerId"] });
export const statusBody = z.strictObject({ status: z.enum(STATUSES) });
export const paymentBody = z.strictObject({ amount: z.number().int().min(1) });
export const orderQuery = z.object({ status: z.enum(STATUSES).optional(), q: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1) });

export type OrderQuery = z.infer<typeof orderQuery>;
export interface Rule { id: string; name: string; mode: Mode; payBefore: boolean; payAfter: boolean; methodIds: string[]; minOrder: number; freeFrom: number; delay: string; active: boolean }
export interface PaymentMethod { id: string; name: string; online: boolean; active: boolean }
export interface CheckoutConfig {
  rules: Rule[]; methods: PaymentMethod[]; zones: { name: string; fee: number }[];
  pickup: { days: string[]; from: string; to: string; capacity: number; timezone: string } | null;
}
export interface StockProduct { id: string; reference: string; name: string; price: number; promoPrice: number | null; stock: number; active: boolean; unitCost: number | null }
export interface OrderRecord { number: number; customerId: string; mode: Mode; status: OrderStatus; total: number; deliveryFee: number; paidAmount: number; items: { productId: string; quantity: number }[] }

export interface OrderDraft {
  customer: { id: string } | { name: string; phone: string | null; city: string | null };
  source: "SITE" | "DASHBOARD"; channel: string | null; mode: Mode; paymentMethod: string;
  discount: number; deliveryFee: number; total: number; appointment: Date | null;
  deliveryCity: string | null; deliveryAddress: string | null; contactName: string | null; contactPhone: string | null;
  items: { productId: string; name: string; unitPrice: number; unitCost: number | null; quantity: number }[];
}
