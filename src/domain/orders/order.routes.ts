import { Router, type Request, type RequestHandler, type Response } from "express";
import rateLimit from "express-rate-limit";
import { AppError } from "../../shared/errors.js";
import { currentProfile } from "../auth/auth.middleware.js";
import type { OrderService } from "./order.service.js";

const customerId = (res: Response) => {
  const profile = currentProfile(res);
  return profile?.type === "customer" ? profile.id : null;
};

export function createOrderRoutes(service: OrderService, authenticate: RequestHandler, guard: RequestHandler[]) {
  // Guests may order, but a token that is sent must be valid.
  const optional: RequestHandler = (req, res, next) => (req.headers.authorization ? authenticate(req, res, next) : next());
  const limit = rateLimit({ windowMs: 10 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many orders, try again later" } } });

  return Router()
    .get("/checkout/options", async (_req, res) => { res.json(await service.options()); })
    .post("/orders", limit, optional, async (req, res) => { res.status(201).json(await service.placeSite(req.body, customerId(res))); })
    .post("/me/orders/:number/cancel", authenticate, async (req, res) => {
      const id = customerId(res);
      if (!id) throw new AppError(403, "FORBIDDEN", "Customer account required");
      await service.cancelOwn(Number(req.params.number), id);
      res.status(204).end();
    })
    .get("/admin/orders", ...guard, async (req: Request, res: Response) => { res.json(await service.list(req.query)); })
    .get("/admin/orders/:number", ...guard, async (req: Request, res: Response) => { res.json(await service.get(Number(req.params.number))); })
    .post("/admin/orders", ...guard, async (req: Request, res: Response) => { res.status(201).json(await service.placeManual(req.body)); })
    .patch("/admin/orders/:number/status", ...guard, async (req: Request, res: Response) => { res.json(await service.setStatus(Number(req.params.number), req.body)); })
    .post("/admin/orders/:number/payments", ...guard, async (req: Request, res: Response) => { res.json(await service.recordPayment(Number(req.params.number), req.body)); });
}
