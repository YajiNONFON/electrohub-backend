import type { RequestHandler, Response } from "express";
import { AppError } from "../../shared/errors.js";
import type { AuthService } from "./auth.service.js";
import type { AuthUser, Permission, Profile, VerifyToken } from "./auth.types.js";

export const currentUser = (res: Response) => res.locals.user as AuthUser;
export const currentProfile = (res: Response) => res.locals.profile as Profile | null;

export function createGuards(verify: VerifyToken, service: AuthService) {
  const authenticate: RequestHandler = async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const user = token ? await verify(token) : null;
    if (!user) throw new AppError(401, "UNAUTHENTICATED", "A valid access token is required");
    res.locals.user = user;
    res.locals.profile = await service.getProfile(user);
    next();
  };

  const requirePermission = (permission: Permission): RequestHandler => (_req, res, next) => {
    const profile = currentProfile(res);
    if (profile?.type !== "member" || !profile.permissions.includes(permission)) {
      throw new AppError(403, "FORBIDDEN", "You are not allowed to do this");
    }
    next();
  };

  return { authenticate, requirePermission };
}
