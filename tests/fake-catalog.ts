import type { CatalogRepository } from "../src/domain/catalog/catalog.repository.js";
import type { ProductRecord } from "../src/domain/catalog/catalog.types.js";

const base: ProductRecord = {
  id: "p1", reference: "EH-0001", name: "Headphones", description: "Demo", price: 30000, promoPrice: null, stock: 4, alertThreshold: 5,
  warranty: "", color: "", variantGroup: null, features: {}, images: [], active: true, featured: false,
  brand: { id: "b1", name: "Demo" }, subcategory: { id: "s1", name: "Headphones", category: { id: "c1", name: "Audio" } },
};

export function createFakeCatalog(): CatalogRepository {
  const products = new Map([[base.reference, { ...base }], ["EH-0002", { ...base, id: "p2", reference: "EH-0002", active: false }]]);
  return {
    listProducts: async (_q, includeInactive) => {
      const items = [...products.values()].filter((p) => includeInactive || p.active);
      return { items, total: items.length };
    },
    findProduct: async (reference) => products.get(reference) ?? null,
    createProduct: async ({ brandId: _b, subcategoryId: _s, ...data }) => ({ ...base, ...data, reference: "EH-0003" }),
    updateProduct: async (reference, { brandId: _b, subcategoryId: _s, ...data }) => {
      const next = { ...products.get(reference)!, ...data };
      products.set(reference, next);
      return next;
    },
    listCategories: async () => [],
    listBrands: async () => [],
    createCategory: async (name) => ({ id: "c2", name }),
    createSubcategory: async (categoryId, name) => ({ id: "s2", categoryId, name }),
    createBrand: async (name) => ({ id: "b2", name }),
    rename: async (_kind, id, name) => ({ id, name }),
    remove: async (_kind, id) => { if (id === "used") throw Object.assign(new Error("fk"), { code: "P2003" }); },
  };
}
