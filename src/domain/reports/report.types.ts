import { z } from "zod";

const amount = z.number().int().min(0).max(1_000_000_000);
const day = z.iso.date();

export const purchaseBody = z.strictObject({
  reference: z.string().max(20),
  quantity: z.number().int().min(1).max(100_000),
  unitPrice: amount,
  transport: amount.default(0),
  customs: amount.default(0),
  other: amount.default(0),
  date: day,
});
export const periodQuery = z
  .object({ from: day, to: day, format: z.enum(["json", "csv"]).default("json") })
  .refine((q) => q.from <= q.to, { message: "from must not be after to", path: ["from"] });

export type NewPurchase = z.infer<typeof purchaseBody>;
export interface CostRow { productId: string; quantity: number; unitPrice: number; transport: number; customs: number; other: number }
export interface SoldOrder { discount: number; items: { productId: string; name: string; unitPrice: number; unitCost: number | null; quantity: number }[] }
