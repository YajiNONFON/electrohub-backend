import { Router, type Request, type RequestHandler, type Response } from "express";
import type { DeliveryService } from "./delivery.service.js";

export function createDeliveryRoutes(service: DeliveryService, guard: RequestHandler[]) {
  const number = (req: Request) => Number(req.params.number);
  return Router()
    .get("/admin/couriers", ...guard, async (_req: Request, res: Response) => { res.json(await service.couriers()); })
    .post("/admin/couriers", ...guard, async (req: Request, res: Response) => { res.status(201).json(await service.createCourier(req.body)); })
    .patch("/admin/couriers/:id", ...guard, async (req: Request, res: Response) => { res.json(await service.updateCourier(String(req.params.id), req.body)); })
    .get("/admin/deliveries", ...guard, async (req: Request, res: Response) => { res.json(await service.deliveries(req.query)); })
    .get("/admin/pickups", ...guard, async (_req: Request, res: Response) => { res.json(await service.pickups()); })
    .post("/admin/orders/:number/assign", ...guard, async (req: Request, res: Response) => { res.json(await service.assign(number(req), req.body)); })
    .post("/admin/orders/:number/failure", ...guard, async (req: Request, res: Response) => { res.json(await service.fail(number(req), req.body)); })
    .post("/admin/orders/:number/retry", ...guard, async (req: Request, res: Response) => { res.json(await service.retry(number(req))); })
    .post("/admin/orders/:number/handover", ...guard, async (req: Request, res: Response) => { res.json(await service.handover(number(req), req.body)); });
}
