import { z } from "zod";

const text = z.string().trim().min(1).max(200);
const amount = z.number().int().min(0).max(1_000_000_000);
const flag = z.enum(["true", "false"]).transform((v) => v === "true");

export const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(100).optional(),
  brand: z.string().max(100).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  promo: flag.optional(),
  inStock: flag.optional(),
  featured: flag.optional(),
  sort: z.enum(["recent", "price_asc", "price_desc"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

const productFields = {
  name: text,
  description: z.string().trim().min(1).max(5000),
  price: amount,
  promoPrice: amount.nullable(),
  alertThreshold: amount,
  warranty: z.string().trim().max(200),
  color: z.string().trim().max(50),
  variantGroup: z.string().trim().max(50).nullable(),
  features: z.record(z.string().max(60), z.string().max(200)),
  images: z.array(z.string().max(2000)).max(10),
  active: z.boolean(),
  featured: z.boolean(),
  brandId: text,
  subcategoryId: text,
};

export const createProduct = z.strictObject({
  ...productFields,
  promoPrice: productFields.promoPrice.default(null),
  alertThreshold: productFields.alertThreshold.default(5),
  warranty: productFields.warranty.default(""),
  color: productFields.color.default(""),
  variantGroup: productFields.variantGroup.default(null),
  features: productFields.features.default({}),
  images: productFields.images.default([]),
  active: productFields.active.default(true),
  featured: productFields.featured.default(false),
  stock: amount.default(0),
});

// Stock is deliberately absent: it only changes through stock movements.
export const updateProduct = z.strictObject(productFields).partial();
export const nameBody = z.strictObject({ name: text });

export type ListQuery = z.infer<typeof listQuery>;
export type CreateProduct = z.infer<typeof createProduct>;
export type UpdateProduct = z.infer<typeof updateProduct>;

export interface ProductRecord {
  id: string; reference: string; name: string; description: string; price: number; promoPrice: number | null;
  stock: number; alertThreshold: number; warranty: string; color: string; variantGroup: string | null;
  features: unknown; images: string[]; active: boolean; featured: boolean;
  brand: { id: string; name: string };
  subcategory: { id: string; name: string; category: { id: string; name: string } };
}
