import { z } from "zod";
import { AppError } from "../../shared/errors.js";
import type { VerifyToken } from "./auth.types.js";

const userSchema = z.object({ id: z.string(), email: z.string(), email_confirmed_at: z.string().nullish() });

/** Asks Supabase Auth who owns the token, so revoked sessions are rejected too. */
export function createSupabaseVerifier(url: string, key: string): VerifyToken {
  return async (token) => {
    const res = await fetch(new URL("/auth/v1/user", url), {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 401 || res.status === 403) return null;
    if (!res.ok) throw new AppError(503, "AUTH_UNAVAILABLE", "Authentication service unavailable");
    const user = userSchema.parse(await res.json());
    return { id: user.id, email: user.email, emailConfirmed: Boolean(user.email_confirmed_at) };
  };
}
