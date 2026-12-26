export const PERMISSIONS = ["products", "stock", "orders", "customers", "deliveries", "promotions", "reports", "settings"] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Identity proven by the authentication provider. */
export interface AuthUser { id: string; email: string; emailConfirmed: boolean }

export interface MemberProfile { type: "member"; id: string; name: string; email: string; role: string; permissions: string[] }
export interface CustomerProfile { type: "customer"; id: string; name: string; email: string | null; phone: string | null; city: string | null }
export type Profile = MemberProfile | CustomerProfile;

export type VerifyToken = (token: string) => Promise<AuthUser | null>;
