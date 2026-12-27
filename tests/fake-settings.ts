import type { SettingsRepository } from "../src/domain/settings/settings.repository.js";

export function createFakeSettings(): SettingsRepository {
  const echo = async (...values: unknown[]) => values[values.length - 1];
  const nothing = async () => {};
  return {
    overview: async () => ({}), timeZone: async () => "Africa/Porto-Novo", saveStore: echo,
    countMethods: async (ids) => ids.filter((i) => i === "momo").length,
    createMethod: echo, updateMethod: echo, findRule: async () => null, createRule: echo, updateRule: echo, deleteRule: nothing,
    saveZone: async (name, fee) => ({ name, fee }), deleteZone: nothing,
    promotions: async () => [], createPromotion: echo, updatePromotion: echo, deletePromotion: nothing,
    team: async () => ({ members: [], roles: [] }),
    findRole: async (id) => (id === "power" ? { id, name: "Power", permissions: ["customers"] } : { id, name: "Stock", permissions: ["stock"] }),
    createRole: async (name, permissions) => ({ name, permissions }), updateRole: echo,
    createMember: echo, updateMember: echo, deleteMember: nothing,
  };
}
