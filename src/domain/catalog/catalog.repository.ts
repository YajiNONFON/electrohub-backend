import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import type { CreateProduct, ListQuery, ProductRecord, UpdateProduct } from "./catalog.types.js";

export interface CatalogRepository {
  listProducts(query: ListQuery, includeInactive: boolean): Promise<{ items: ProductRecord[]; total: number }>;
  findProduct(reference: string): Promise<ProductRecord | null>;
  createProduct(data: CreateProduct): Promise<ProductRecord>;
  updateProduct(reference: string, data: UpdateProduct): Promise<ProductRecord>;
  listCategories(): Promise<unknown[]>;
  listBrands(): Promise<unknown[]>;
  createCategory(name: string): Promise<unknown>;
  createSubcategory(categoryId: string, name: string): Promise<unknown>;
  createBrand(name: string): Promise<unknown>;
  rename(kind: CatalogKind, id: string, name: string): Promise<unknown>;
  remove(kind: CatalogKind, id: string): Promise<void>;
}
export type CatalogKind = "category" | "subcategory" | "brand";

const include = { brand: true, subcategory: { include: { category: true } } } satisfies Prisma.ProductInclude;

function filters(q: ListQuery, includeInactive: boolean): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [];
  if (!includeInactive) and.push({ active: true });
  if (q.q) and.push({ OR: [{ name: { contains: q.q, mode: "insensitive" } }, { reference: { contains: q.q, mode: "insensitive" } }, { brand: { name: { contains: q.q, mode: "insensitive" } } }] });
  if (q.category) and.push({ subcategory: { category: { name: q.category } } });
  if (q.brand) and.push({ brand: { name: q.brand } });
  if (q.promo !== undefined) and.push({ promoPrice: q.promo ? { not: null } : null });
  if (q.inStock !== undefined) and.push({ stock: q.inStock ? { gt: 0 } : 0 });
  if (q.featured !== undefined) and.push({ featured: q.featured });
  // The price a buyer pays is the promotional one when it exists.
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    const range = { gte: q.minPrice, lte: q.maxPrice };
    and.push({ OR: [{ promoPrice: range }, { promoPrice: null, price: range }] });
  }
  return { AND: and };
}

export function createCatalogRepository(db: PrismaClient): CatalogRepository {
  return {
    async listProducts(q, includeInactive) {
      const where = filters(q, includeInactive);
      // Price sorting uses the regular price; promotions do not reorder the list.
      const orderBy: Prisma.ProductOrderByWithRelationInput[] = [q.sort === "recent" ? { createdAt: "desc" } : { price: q.sort === "price_asc" ? "asc" : "desc" }, { id: "asc" }];
      const [items, total] = await Promise.all([
        db.product.findMany({ where, include, orderBy, skip: (q.page - 1) * q.limit, take: q.limit }),
        db.product.count({ where }),
      ]);
      return { items, total };
    },
    findProduct: (reference) => db.product.findUnique({ where: { reference }, include }),
    createProduct: (data) =>
      db.$transaction(async (tx) => {
        const last = await tx.product.findFirst({ where: { reference: { startsWith: "EH-" } }, orderBy: { reference: "desc" }, select: { reference: true } });
        const reference = `EH-${String(Number(last?.reference.slice(3) ?? 0) + 1).padStart(4, "0")}`;
        const product = await tx.product.create({ data: { ...data, reference }, include });
        if (data.stock > 0) await tx.stockMovement.create({ data: { productId: product.id, quantity: data.stock, reason: "ADJUSTMENT", note: "Initial stock" } });
        return product;
      }),
    updateProduct: (reference, data) => db.product.update({ where: { reference }, data, include }),
    listCategories: () => db.category.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }], include: { subcategories: { orderBy: { name: "asc" } } } }),
    listBrands: () => db.brand.findMany({ orderBy: { name: "asc" } }),
    createCategory: (name) => db.category.create({ data: { name } }),
    createSubcategory: (categoryId, name) => db.subcategory.create({ data: { categoryId, name } }),
    createBrand: (name) => db.brand.create({ data: { name } }),
    rename(kind, id, name) {
      const args = { where: { id }, data: { name } };
      return kind === "category" ? db.category.update(args) : kind === "subcategory" ? db.subcategory.update(args) : db.brand.update(args);
    },
    async remove(kind, id) {
      const args = { where: { id } };
      if (kind === "category") await db.category.delete(args);
      else if (kind === "subcategory") await db.subcategory.delete(args);
      else await db.brand.delete(args);
    },
  };
}
