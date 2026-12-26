import type { Request, Response } from "express";
import type { CatalogService } from "./catalog.service.js";

const param = (req: Request, name: string) => String(req.params[name]);

export function createCatalogController(service: CatalogService) {
  return {
    listPublic: async (req: Request, res: Response) => { res.json(await service.list(req.query, false)); },
    listAdmin: async (req: Request, res: Response) => { res.json(await service.list(req.query, true)); },
    getPublic: async (req: Request, res: Response) => { res.json(await service.getPublic(param(req, "reference"))); },
    create: async (req: Request, res: Response) => { res.status(201).json(await service.create(req.body)); },
    update: async (req: Request, res: Response) => { res.json(await service.update(param(req, "reference"), req.body)); },
    archive: async (req: Request, res: Response) => { await service.archive(param(req, "reference")); res.status(204).end(); },
    categories: async (_req: Request, res: Response) => { res.json(await service.categories()); },
    brands: async (_req: Request, res: Response) => { res.json(await service.brands()); },
    createCategory: async (req: Request, res: Response) => { res.status(201).json(await service.createCategory(req.body)); },
    createSubcategory: async (req: Request, res: Response) => { res.status(201).json(await service.createSubcategory(param(req, "id"), req.body)); },
    createBrand: async (req: Request, res: Response) => { res.status(201).json(await service.createBrand(req.body)); },
  };
}
