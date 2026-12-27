import { AppError } from "../../shared/errors.js";
import { startOfDay } from "../reports/report.calc.js";
import type { SettingsRepository } from "./settings.repository.js";
import * as schema from "./settings.types.js";

export function createSettingsService(repo: SettingsRepository) {
  // Payment timing follows from the mode; only pickup leaves a choice to the merchant.
  async function normalizeRule(rule: schema.RuleData): Promise<schema.RuleData> {
    const result = { ...rule, ...(rule.mode === "COD" && { payBefore: false, payAfter: true }), ...(rule.mode === "PREPAID" && { payBefore: true, payAfter: false }) };
    if (!result.payBefore && !result.payAfter) throw new AppError(400, "INVALID_RULE", "Choose at least one payment moment");
    if (result.active && !result.methodIds.length) throw new AppError(400, "INVALID_RULE", "An active rule needs a payment method");
    if ((await repo.countMethods(result.methodIds)) !== new Set(result.methodIds).size) throw new AppError(400, "INVALID_RULE", "Unknown payment method");
    return result;
  }
  async function endOf(day: string) {
    const next = new Date(`${day}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    return new Date(startOfDay(next.toISOString().slice(0, 10), await repo.timeZone()).getTime() - 1);
  }
  // Nobody can hand out a permission they do not hold themselves.
  function checkGrant(own: string[], granted: string[]) {
    if (granted.some((p) => !own.includes(p))) throw new AppError(403, "FORBIDDEN", "You cannot grant a permission you do not have");
  }
  async function roleFor(own: string[], roleId: string) {
    const role = await repo.findRole(roleId);
    if (!role) throw new AppError(400, "UNKNOWN_ROLE", "This role does not exist");
    checkGrant(own, role.permissions);
  }

  return {
    overview: () => repo.overview(),
    saveStore: (input: unknown) => repo.saveStore(schema.storeBody.parse(input)),
    createMethod: (input: unknown) => repo.createMethod(schema.methodBody.parse(input)),
    updateMethod: (id: string, input: unknown) => repo.updateMethod(id, schema.methodUpdate.parse(input)),
    createRule: async (input: unknown) => repo.createRule(await normalizeRule(schema.ruleBody.parse(input))),
    async updateRule(id: string, input: unknown) {
      const change = schema.ruleUpdate.parse(input);
      const current = await repo.findRule(id);
      if (!current) throw new AppError(404, "RULE_NOT_FOUND", "Rule not found");
      return repo.updateRule(id, await normalizeRule({ ...current, ...change }));
    },
    deleteRule: (id: string) => repo.deleteRule(id),
    saveZone(input: unknown) {
      const { name, fee } = schema.zoneBody.parse(input);
      return repo.saveZone(name, fee);
    },
    deleteZone: (id: string) => repo.deleteZone(id),
    promotions: () => repo.promotions(),
    async createPromotion(input: unknown) {
      const { endsOn, ...data } = schema.promoBody.parse(input);
      return repo.createPromotion({ ...data, endsAt: await endOf(endsOn) });
    },
    async updatePromotion(id: string, input: unknown) {
      const { endsOn, ...data } = schema.promoUpdate.parse(input);
      return repo.updatePromotion(id, { ...data, ...(endsOn && { endsAt: await endOf(endsOn) }) });
    },
    deletePromotion: (id: string) => repo.deletePromotion(id),
    team: () => repo.team(),
    async createRole(own: string[], input: unknown) {
      const { name, permissions } = schema.roleBody.parse(input);
      checkGrant(own, permissions);
      return repo.createRole(name, permissions);
    },
    async updateRole(own: string[], id: string, input: unknown) {
      const { permissions } = schema.roleUpdate.parse(input);
      checkGrant(own, permissions);
      return repo.updateRole(id, permissions);
    },
    async createMember(own: string[], input: unknown) {
      const data = schema.memberBody.parse(input);
      await roleFor(own, data.roleId);
      return repo.createMember(data);
    },
    async updateMember(own: string[], id: string, input: unknown) {
      const { roleId } = schema.memberUpdate.parse(input);
      await roleFor(own, roleId);
      return repo.updateMember(id, roleId);
    },
    deleteMember: (id: string) => repo.deleteMember(id),
  };
}
export type SettingsService = ReturnType<typeof createSettingsService>;
