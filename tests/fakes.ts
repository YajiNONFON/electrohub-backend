import { createFakeAdmin } from "./fake-admin.js";
import { createFakeContent } from "./fake-content.js";
import { createFakeSettings } from "./fake-settings.js";
import { createFakeDeliveries } from "./fake-deliveries.js";
import { createFakeReports } from "./fake-reports.js";
import { createFakeOrders } from "./fake-orders.js";
import { createFakeCatalog } from "./fake-catalog.js";
import type { AuthRepository } from "../src/domain/auth/auth.repository.js";
import type { AuthUser, CustomerProfile, MemberProfile } from "../src/domain/auth/auth.types.js";

export const users: Record<string, AuthUser> = {
  admin: { id: "u-admin", email: "admin@example.test", emailConfirmed: true },
  buyer: { id: "u-buyer", email: "buyer@example.test", emailConfirmed: true },
  unconfirmed: { id: "u-new", email: "invited@example.test", emailConfirmed: false },
};

export function createFakes() {
  const members = new Map<string, MemberProfile>();
  const customers = new Map<string, CustomerProfile>();
  const invitations = new Set(["admin@example.test", "invited@example.test"]);
  const repo: AuthRepository = {
    findMember: async (id) => members.get(id) ?? null,
    linkMember: async (email, id) => {
      if (!invitations.delete(email)) return null;
      const member: MemberProfile = { type: "member", id: "m1", name: "Admin", email, role: "Administrator", permissions: ["settings", "products", "orders", "reports", "stock", "deliveries", "promotions", "customers"] };
      members.set(id, member);
      return member;
    },
    findCustomer: async (id) => customers.get(id) ?? null,
    phoneExists: async (phone) => phone === "+22900000000",
    createCustomer: async ({ authId, ...data }) => {
      const customer: CustomerProfile = { type: "customer", id: `c-${authId}`, ...data };
      customers.set(authId, customer);
      return customer;
    },
    listOrders: async (customerId) => [{ customerId }],
    listRoles: async () => [{ name: "Administrator" }],
  };
  return { ...createFakeAdmin(), contentRepository: createFakeContent(), upload: async () => "https://cdn.example.test/image.png", settingsRepository: createFakeSettings(), deliveryRepository: createFakeDeliveries(), reportRepository: createFakeReports(), orderRepository: createFakeOrders(), catalogRepository: createFakeCatalog(), authRepository: repo, verifyToken: async (token: string) => users[token] ?? null };
}
