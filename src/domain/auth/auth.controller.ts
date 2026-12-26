import type { Request, Response } from "express";
import { AppError } from "../../shared/errors.js";
import { currentProfile, currentUser } from "./auth.middleware.js";
import type { AuthService } from "./auth.service.js";

export function createAuthController(service: AuthService) {
  return {
    me: (_req: Request, res: Response) => {
      res.json({ email: currentUser(res).email, profile: currentProfile(res) });
    },
    register: async (req: Request, res: Response) => {
      res.status(201).json(await service.registerCustomer(currentUser(res), req.body));
    },
    myOrders: async (_req: Request, res: Response) => {
      const profile = currentProfile(res);
      if (profile?.type !== "customer") throw new AppError(403, "FORBIDDEN", "Customer account required");
      res.json(await service.listOrders(profile.id));
    },
    roles: async (_req: Request, res: Response) => {
      res.json(await service.listRoles());
    },
  };
}
