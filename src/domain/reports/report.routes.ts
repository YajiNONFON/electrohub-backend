import { Router, type Request, type RequestHandler, type Response } from "express";
import type { ReportService } from "./report.service.js";

export function createReportRoutes(service: ReportService, reportsGuard: RequestHandler[], stockGuard: RequestHandler[]) {
  return Router()
    .get("/admin/reports/margins", ...reportsGuard, async (req: Request, res: Response) => {
      const result = await service.margins(req.query);
      if (result.format === "csv") res.type("text/csv").attachment("margins.csv").send(result.csv);
      else res.json(result.report);
    })
    .get("/admin/purchases", ...reportsGuard, async (_req: Request, res: Response) => { res.json(await service.purchases()); })
    .post("/admin/purchases", ...stockGuard, async (req: Request, res: Response) => { res.status(201).json(await service.addPurchase(req.body)); });
}
