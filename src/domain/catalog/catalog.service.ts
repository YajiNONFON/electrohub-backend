import { AppError } from "../../shared/errors.js";
import type { CatalogKind, CatalogRepository } from "./catalog.repository.js";
import { createProduct, listQuery, nameBody, updateProduct, type ProductRecord } from "./catalog.types.js";

/** Buyers never see stock quantities or internal thresholds. */
export function toPublicProduct({ stock, alertThreshold: _threshold, active: _active, ...product }: ProductRecord) {
  return { ...product, inStock: stock > 0 };
}

function checkPromo(price: number, promoPrice: number | null) {
  if (promoPrice !== null && promoPrice >= price) throw new AppError(400, "INVALID_PROMO_PRICE", "The promotional price must be lower than the price");
}

export function createCatalogService(repo: CatalogRepository) {
  async function find(reference: string) {
    const product = await repo.findProduct(reference);
    if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");
    return product;
  }
  async function list(input: unknown, backOffice: boolean) {
    const query = listQuery.parse(input);
    const { items, total } = await repo.listProducts(query, backOffice);
    return { items: backOffice ? items : items.map(toPublicProduct), total, page: query.page, hasMore: query.page * query.limit < total };
  }
  return {
    list,
    async getPublic(reference: string) {
      const product = await find(reference);
      if (!product.active) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product not found");
      return toPublicProduct(product);
    },
    async create(input: unknown) {
      const data = createProduct.parse(input);
      checkPromo(data.price, data.promoPrice);
      return repo.createProduct(data);
    },
    async update(reference: string, input: unknown) {
      const data = updateProduct.parse(input);
      const current = await find(reference);
      checkPromo(data.price ?? current.price, data.promoPrice === undefined ? current.promoPrice : data.promoPrice);
      return repo.updateProduct(reference, data);
    },
    // Products are archived, never deleted: past orders still refer to them.
    async archive(reference: string) {
      await find(reference);
      await repo.updateProduct(reference, { active: false });
    },
    categories: () => repo.listCategories(),
    brands: () => repo.listBrands(),
    createCategory: (input: unknown) => repo.createCategory(nameBody.parse(input).name),
    createSubcategory: (categoryId: string, input: unknown) => repo.createSubcategory(categoryId, nameBody.parse(input).name),
    createBrand: (input: unknown) => repo.createBrand(nameBody.parse(input).name),
    rename: (kind: CatalogKind, id: string, input: unknown) => repo.rename(kind, id, nameBody.parse(input).name),
    async remove(kind: CatalogKind, id: string) {
      try {
        await repo.remove(kind, id);
      } catch (error) {
        // The database refuses to delete anything still used by a product.
        if ((error as { code?: string }).code === "P2003") throw new AppError(409, "IN_USE", "Products still use this entry");
        throw error;
      }
    },
  };
}
export type CatalogService = ReturnType<typeof createCatalogService>;
