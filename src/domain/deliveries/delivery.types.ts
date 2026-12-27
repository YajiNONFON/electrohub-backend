import { z } from "zod";

const text = z.string().trim().min(1).max(100);
export const courierBody = z.strictObject({ name: text, phone: z.string().trim().max(20).nullable().default(null), zone: z.string().trim().max(100).nullable().default(null) });
export const courierUpdate = z.strictObject({ name: text, phone: z.string().trim().max(20).nullable(), zone: z.string().trim().max(100).nullable(), active: z.boolean() }).partial();
export const assignBody = z.strictObject({ courierId: text });
export const failureBody = z.strictObject({ reason: z.string().trim().min(3).max(300) });
export const handoverBody = z.strictObject({ collectedAmount: z.number().int().min(0) });
export const deliveryQuery = z.object({ state: z.enum(["UNASSIGNED", "IN_TRANSIT", "DELIVERED", "FAILED"]).optional(), page: z.coerce.number().int().min(1).default(1) });

export type NewCourier = z.infer<typeof courierBody>;
export type CourierUpdate = z.infer<typeof courierUpdate>;
export type DeliveryState = "UNASSIGNED" | "IN_TRANSIT" | "DELIVERED" | "FAILED";
export interface Courier { id: string; name: string; phone: string | null; zone: string | null; active: boolean }
export interface Parcel {
  number: number; mode: "COD" | "PREPAID" | "PICKUP"; status: string; deliveryStatus: DeliveryState | null;
  total: number; paidAmount: number; courierId: string | null;
}
export type ParcelChange = Partial<Pick<Parcel, "status" | "deliveryStatus" | "paidAmount" | "courierId">> & { paymentStatus?: "PAID"; deliveryNote?: string | null };
