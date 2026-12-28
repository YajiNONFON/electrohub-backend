import { Router, type RequestHandler } from "express";
import { createCatalogController } from "./catalog.controller.js";
import type { CatalogService } from "./catalog.service.js";

export function createCatalogRoutes(service: CatalogService, guard: RequestHandler[]) {
  const c = createCatalogController(service);
  const router = Router();
  for (const [path, kind] of [["categories", "category"], ["subcategories", "subcategory"], ["brands", "brand"]] as const) {
    router.patch(`/admin/${path}/:id`, ...guard, async (req, res) => { res.json(await service.rename(kind, String(req.params.id), req.body)); });
    router.delete(`/admin/${path}/:id`, ...guard, async (req, res) => { await service.remove(kind, String(req.params.id)); res.status(204).end(); });
  }
  return router
    .get("/products", c.listPublic)
    .get("/products/:reference", c.getPublic)
    .get("/categories", c.categories)
    .get("/brands", c.brands)
    .get("/admin/products", guard, c.listAdmin)
    .post("/admin/products", guard, c.create)
    .patch("/admin/products/:reference", guard, c.update)
    .delete("/admin/products/:reference", guard, c.archive)
    .post("/admin/categories", guard, c.createCategory)
    .post("/admin/categories/:id/subcategories", guard, c.createSubcategory)
    .post("/admin/brands", guard, c.createBrand);
}
