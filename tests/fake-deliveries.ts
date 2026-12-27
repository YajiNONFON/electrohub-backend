import type { DeliveryRepository } from "../src/domain/deliveries/delivery.repository.js";
import type { Courier, Parcel } from "../src/domain/deliveries/delivery.types.js";

export function createFakeDeliveries(): DeliveryRepository {
  const courier: Courier = { id: "k1", name: "Courier", phone: null, zone: null, active: true };
  let parcel: Parcel = { number: 1, mode: "COD", status: "PREPARING", deliveryStatus: "UNASSIGNED", total: 47000, paidAmount: 2000, courierId: null };
  return {
    couriers: async () => [courier],
    findCourier: async (id) => (id === courier.id ? courier : null),
    createCourier: async (data) => ({ id: "k2", active: true, ...data }),
    updateCourier: async (_id, data) => ({ ...courier, ...data }),
    deliveries: async () => ({ items: [parcel], total: 1 }),
    pickups: async () => [],
    find: async (number) => (number === 1 ? parcel : null),
    update: async (_current, change) => (parcel = { ...parcel, ...change }),
  };
}
