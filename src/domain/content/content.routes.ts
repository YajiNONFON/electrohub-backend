import express, { Router, type Request, type RequestHandler, type Response } from "express";
import type { ContentService } from "./content.service.js";

const id = (req: Request) => String(req.params.id);

export function createContentRoutes(service: ContentService, content: RequestHandler[], uploads: RequestHandler[]) {
  const router = Router();
  router.get("/content", async (_req, res) => { res.json(await service.publicContent()); });
  router.get("/articles/:slug", async (req, res) => { res.json(await service.publicArticle(String(req.params.slug))); });
  // The guard runs before the body is read, so strangers cannot send large files.
  router.post("/admin/uploads", ...uploads, express.raw({ type: "image/*", limit: "3mb" }), async (req: Request, res: Response) => {
    res.status(201).json(await service.upload(req.body));
  });
  type Work = (req: Request) => Promise<unknown>;
  const add = (method: "get" | "post" | "patch" | "delete", path: string, work: Work) =>
    router[method](`/admin/${path}`, ...content, async (req: Request, res: Response) => {
      const result = await work(req);
      if (method === "delete") res.status(204).end();
      else res.status(method === "post" ? 201 : 200).json(result);
    });
  add("get", "banners", () => service.banners());
  add("post", "banners", (req) => service.createBanner(req.body));
  add("patch", "banners/:id", (req) => service.updateBanner(id(req), req.body));
  add("delete", "banners/:id", (req) => service.deleteBanner(id(req)));
  add("get", "articles", () => service.articles());
  add("post", "articles", (req) => service.createArticle(req.body));
  add("patch", "articles/:id", (req) => service.updateArticle(id(req), req.body));
  add("delete", "articles/:id", (req) => service.deleteArticle(id(req)));
  return router;
}
