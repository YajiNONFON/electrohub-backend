import { Router } from "express";
import { createAuthController } from "./auth.controller.js";
import { createGuards } from "./auth.middleware.js";
import type { AuthService } from "./auth.service.js";
import type { VerifyToken } from "./auth.types.js";

export function createAuthRoutes(verify: VerifyToken, service: AuthService) {
  const { authenticate, requirePermission } = createGuards(verify, service);
  const controller = createAuthController(service);
  return Router()
    .get("/me", authenticate, controller.me)
    .post("/me/customer", authenticate, controller.register)
    .get("/me/orders", authenticate, controller.myOrders)
    .get("/roles", authenticate, requirePermission("settings"), controller.roles);
}
