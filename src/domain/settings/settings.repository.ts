import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import type { MethodData, PromoData, Role, RuleData, StoreData } from "./settings.types.js";

export interface SettingsRepository {
  overview(): Promise<unknown>;
  timeZone(): Promise<string>;
  saveStore(data: StoreData): Promise<unknown>;
  countMethods(ids: string[]): Promise<number>;
  createMethod(data: MethodData): Promise<unknown>;
  updateMethod(id: string, data: Partial<MethodData>): Promise<unknown>;
  findRule(id: string): Promise<RuleData | null>;
  createRule(data: RuleData): Promise<unknown>;
  updateRule(id: string, data: RuleData): Promise<unknown>;
  deleteRule(id: string): Promise<void>;
  saveZone(name: string, fee: number): Promise<unknown>;
  deleteZone(id: string): Promise<void>;
  promotions(): Promise<unknown[]>;
  createPromotion(data: PromoData): Promise<unknown>;
  updatePromotion(id: string, data: Partial<PromoData>): Promise<unknown>;
  deletePromotion(id: string): Promise<void>;
  team(): Promise<unknown>;
  findRole(id: string): Promise<Role | null>;
  createRole(name: string, permissions: string[]): Promise<unknown>;
  updateRole(id: string, permissions: string[]): Promise<unknown>;
  createMember(data: { name: string; email: string; roleId: string }): Promise<unknown>;
  updateMember(id: string, roleId: string): Promise<unknown>;
  deleteMember(id: string): Promise<void>;
}

export function createSettingsRepository(db: PrismaClient): SettingsRepository {
  /** Rolls back any change that would leave no signed-up member able to manage settings. */
  const keepingAnAdmin = <T>(change: (tx: Prisma.TransactionClient) => Promise<T>) =>
    db.$transaction(async (tx) => {
      const result = await change(tx);
      const admins = await tx.member.count({ where: { authId: { not: null }, role: { permissions: { has: "settings" } } } });
      if (!admins) throw new AppError(409, "LAST_ADMIN", "At least one administrator must remain");
      return result;
    }, { isolationLevel: "Serializable" });

  return {
    async overview() {
      const [store, methods, rules, zones] = await Promise.all([db.storeSettings.findUnique({ where: { id: 1 } }), db.paymentMethod.findMany(), db.salesRule.findMany(), db.zone.findMany({ orderBy: { name: "asc" } })]);
      return { store, methods, rules, zones };
    },
    async timeZone() {
      return (await db.storeSettings.findUnique({ where: { id: 1 } }))?.timezone ?? "Africa/Porto-Novo";
    },
    saveStore: (data) => db.storeSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } }),
    countMethods: (ids) => db.paymentMethod.count({ where: { id: { in: ids } } }),
    createMethod: (data) => db.paymentMethod.create({ data }),
    updateMethod: (id, data) => db.paymentMethod.update({ where: { id }, data }),
    findRule: (id) => db.salesRule.findUnique({ where: { id }, omit: { id: true } }),
    createRule: (data) => db.salesRule.create({ data }),
    updateRule: (id, data) => db.salesRule.update({ where: { id }, data }),
    async deleteRule(id) { await db.salesRule.delete({ where: { id } }); },
    saveZone: (name, fee) => db.zone.upsert({ where: { name }, update: { fee }, create: { name, fee } }),
    async deleteZone(id) { await db.zone.delete({ where: { id } }); },
    promotions: () => db.promotion.findMany({ orderBy: { endsAt: "desc" } }),
    createPromotion: (data) => db.promotion.create({ data }),
    updatePromotion: (id, data) => db.promotion.update({ where: { id }, data }),
    async deletePromotion(id) { await db.promotion.delete({ where: { id } }); },
    async team() {
      const [members, roles] = await Promise.all([db.member.findMany({ select: { id: true, name: true, email: true, roleId: true, authId: true } }), db.role.findMany({ orderBy: { name: "asc" } })]);
      // The provider identifier stays internal.
      return { members: members.map(({ authId, ...m }) => ({ ...m, joined: authId !== null })), roles };
    },
    findRole: (id) => db.role.findUnique({ where: { id } }),
    createRole: (name, permissions) => db.role.create({ data: { name, permissions } }),
    updateRole: (id, permissions) => keepingAnAdmin((tx) => tx.role.update({ where: { id }, data: { permissions } })),
    createMember: (data) => db.member.create({ data, select: { id: true, name: true, email: true, roleId: true } }),
    updateMember: (id, roleId) => keepingAnAdmin((tx) => tx.member.update({ where: { id }, data: { roleId }, select: { id: true, name: true, email: true, roleId: true } })),
    async deleteMember(id) { await keepingAnAdmin((tx) => tx.member.delete({ where: { id } })); },
  };
}
