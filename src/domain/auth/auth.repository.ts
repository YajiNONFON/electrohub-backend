import type { PrismaClient } from "../../generated/prisma/client.js";
import type { CustomerProfile, MemberProfile } from "./auth.types.js";

export interface NewCustomer { authId: string; email: string; name: string; phone: string | null; city: string | null }

export interface AuthRepository {
  findMember(authId: string): Promise<MemberProfile | null>;
  linkMember(email: string, authId: string): Promise<MemberProfile | null>;
  findCustomer(authId: string): Promise<CustomerProfile | null>;
  phoneExists(phone: string): Promise<boolean>;
  createCustomer(data: NewCustomer): Promise<CustomerProfile>;
  listOrders(customerId: string): Promise<unknown[]>;
  listRoles(): Promise<unknown[]>;
}

type MemberRow = { id: string; name: string; email: string; role: { name: string; permissions: string[] } };
const toMember = (m: MemberRow): MemberProfile => ({ type: "member", id: m.id, name: m.name, email: m.email, role: m.role.name, permissions: m.role.permissions });
const customerFields = { id: true, name: true, email: true, phone: true, city: true } as const;

export function createAuthRepository(db: PrismaClient): AuthRepository {
  return {
    async findMember(authId) {
      const member = await db.member.findUnique({ where: { authId }, include: { role: true } });
      return member && toMember(member);
    },
    async linkMember(email, authId) {
      // Only an invitation that nobody has claimed yet can be linked.
      const { count } = await db.member.updateMany({ where: { email: email.toLowerCase(), authId: null }, data: { authId } });
      return count ? this.findMember(authId) : null;
    },
    async findCustomer(authId) {
      const customer = await db.customer.findUnique({ where: { authId }, select: customerFields });
      return customer && { type: "customer", ...customer };
    },
    async phoneExists(phone) {
      return (await db.customer.count({ where: { phone } })) > 0;
    },
    async createCustomer(data) {
      const customer = await db.customer.create({ data, select: customerFields });
      return { type: "customer", ...customer };
    },
    // Unit costs are internal: they are never selected for a customer.
    listOrders: (customerId) =>
      db.order.findMany({
        where: { customerId },
        orderBy: { createdAt: "desc" },
        select: { number: true, status: true, paymentStatus: true, total: true, paidAmount: true, createdAt: true, appointment: true, items: { select: { name: true, unitPrice: true, quantity: true } } },
      }),
    listRoles: () => db.role.findMany({ orderBy: { name: "asc" } }),
  };
}
