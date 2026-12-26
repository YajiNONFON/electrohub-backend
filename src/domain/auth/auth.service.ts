import { z } from "zod";
import { AppError } from "../../shared/errors.js";
import type { AuthRepository } from "./auth.repository.js";
import type { AuthUser, Profile } from "./auth.types.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().regex(/^\+?[0-9 ]{8,20}$/).transform((p) => p.replace(/ /g, "")).optional(),
  city: z.string().trim().max(100).optional(),
});

export function createAuthService(repo: AuthRepository) {
  async function getProfile(user: AuthUser): Promise<Profile | null> {
    const member = await repo.findMember(user.id);
    if (member) return member;
    // A team invitation is matched by email, only once the address is verified.
    if (user.emailConfirmed) {
      const linked = await repo.linkMember(user.email, user.id);
      if (linked) return linked;
    }
    return repo.findCustomer(user.id);
  }

  return {
    getProfile,
    async registerCustomer(user: AuthUser, input: unknown) {
      const data = registerSchema.parse(input);
      if (!user.emailConfirmed) throw new AppError(403, "EMAIL_NOT_CONFIRMED", "Confirm your email address first");
      if (await getProfile(user)) throw new AppError(409, "PROFILE_EXISTS", "A profile already exists");
      // A phone number is not proof of identity: never attach an existing customer record to it.
      if (data.phone && (await repo.phoneExists(data.phone))) throw new AppError(409, "PHONE_IN_USE", "This phone number is already registered, please contact the store");
      return repo.createCustomer({ authId: user.id, email: user.email.toLowerCase(), name: data.name, phone: data.phone ?? null, city: data.city ?? null });
    },
    listOrders: (customerId: string) => repo.listOrders(customerId),
    listRoles: () => repo.listRoles(),
  };
}
export type AuthService = ReturnType<typeof createAuthService>;
