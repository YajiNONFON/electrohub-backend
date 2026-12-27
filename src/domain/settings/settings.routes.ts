import { Router, type Request, type RequestHandler, type Response } from "express";
import { currentProfile } from "../auth/auth.middleware.js";
import type { SettingsService } from "./settings.service.js";

const id = (req: Request) => String(req.params.id);
// Routes are guarded, so the profile is always a team member here.
const own = (res: Response) => {
  const profile = currentProfile(res);
  return profile?.type === "member" ? profile.permissions : [];
};

export function createSettingsRoutes(service: SettingsService, settings: RequestHandler[], promotions: RequestHandler[]) {
  const router = Router();
  type Work = (req: Request, res: Response) => Promise<unknown>;
  const add = (method: "get" | "post" | "put" | "patch" | "delete", path: string, guard: RequestHandler[], work: Work) =>
    router[method](`/admin/${path}`, ...guard, async (req: Request, res: Response) => {
      const result = await work(req, res);
      if (method === "delete") res.status(204).end();
      else res.status(method === "post" ? 201 : 200).json(result);
    });

  add("get", "settings", settings, () => service.overview());
  add("put", "settings/store", settings, (req) => service.saveStore(req.body));
  add("post", "payment-methods", settings, (req) => service.createMethod(req.body));
  add("patch", "payment-methods/:id", settings, (req) => service.updateMethod(id(req), req.body));
  add("post", "rules", settings, (req) => service.createRule(req.body));
  add("patch", "rules/:id", settings, (req) => service.updateRule(id(req), req.body));
  add("delete", "rules/:id", settings, (req) => service.deleteRule(id(req)));
  add("put", "zones", settings, (req) => service.saveZone(req.body));
  add("delete", "zones/:id", settings, (req) => service.deleteZone(id(req)));
  add("get", "promotions", promotions, () => service.promotions());
  add("post", "promotions", promotions, (req) => service.createPromotion(req.body));
  add("patch", "promotions/:id", promotions, (req) => service.updatePromotion(id(req), req.body));
  add("delete", "promotions/:id", promotions, (req) => service.deletePromotion(id(req)));
  add("get", "team", settings, () => service.team());
  add("post", "roles", settings, (req, res) => service.createRole(own(res), req.body));
  add("patch", "roles/:id", settings, (req, res) => service.updateRole(own(res), id(req), req.body));
  add("post", "members", settings, (req, res) => service.createMember(own(res), req.body));
  add("patch", "members/:id", settings, (req, res) => service.updateMember(own(res), id(req), req.body));
  add("delete", "members/:id", settings, (req) => service.deleteMember(id(req)));
  return router;
}
