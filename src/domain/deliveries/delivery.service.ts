import { AppError } from "../../shared/errors.js";
import type { DeliveryRepository } from "./delivery.repository.js";
import { assignBody, courierBody, courierUpdate, deliveryQuery, failureBody, handoverBody, type Parcel } from "./delivery.types.js";

const wrongState = (message: string) => new AppError(409, "INVALID_DELIVERY_STATE", message);

export function createDeliveryService(repo: DeliveryRepository) {
  async function find(number: number) {
    const parcel = Number.isSafeInteger(number) && number > 0 ? await repo.find(number) : null;
    if (!parcel) throw new AppError(404, "ORDER_NOT_FOUND", "Order not found");
    return parcel;
  }
  const inTransit = (p: Parcel) => p.status === "SHIPPED" && p.deliveryStatus === "IN_TRANSIT";

  return {
    couriers: () => repo.couriers(),
    createCourier: (input: unknown) => repo.createCourier(courierBody.parse(input)),
    updateCourier: (id: string, input: unknown) => repo.updateCourier(id, courierUpdate.parse(input)),
    async deliveries(input: unknown) {
      const { state, page } = deliveryQuery.parse(input);
      const result = await repo.deliveries(state, page);
      return { ...result, page, hasMore: page * 20 < result.total };
    },
    pickups: () => repo.pickups(),
    async assign(number: number, input: unknown) {
      const { courierId } = assignBody.parse(input);
      const parcel = await find(number);
      if (parcel.mode === "PICKUP" || (parcel.status !== "PREPARING" && parcel.status !== "SHIPPED")) throw wrongState("Only a prepared delivery can be assigned");
      const courier = await repo.findCourier(courierId);
      if (!courier?.active) throw new AppError(400, "COURIER_UNAVAILABLE", "This courier is not available");
      return repo.update(parcel, { courierId, status: "SHIPPED", deliveryStatus: "IN_TRANSIT", deliveryNote: null });
    },
    async fail(number: number, input: unknown) {
      const { reason } = failureBody.parse(input);
      const parcel = await find(number);
      if (!inTransit(parcel)) throw wrongState("This delivery is not in progress");
      return repo.update(parcel, { deliveryStatus: "FAILED", deliveryNote: reason });
    },
    async retry(number: number) {
      const parcel = await find(number);
      if (parcel.deliveryStatus !== "FAILED" || parcel.status !== "SHIPPED") throw wrongState("Only a failed delivery can be retried");
      return repo.update(parcel, { deliveryStatus: "IN_TRANSIT" });
    },
    // Handing over and cashing in happen together.
    async handover(number: number, input: unknown) {
      const { collectedAmount } = handoverBody.parse(input);
      const parcel = await find(number);
      const pickup = parcel.mode === "PICKUP";
      if (pickup ? parcel.status !== "READY_FOR_PICKUP" : !inTransit(parcel)) throw wrongState("This order is not ready to be handed over");
      const due = parcel.total - parcel.paidAmount;
      if (collectedAmount !== due) throw new AppError(400, "WRONG_AMOUNT", `The amount to collect is ${due}`);
      return repo.update(parcel, { status: pickup ? "PICKED_UP" : "DELIVERED", deliveryStatus: pickup ? null : "DELIVERED", paidAmount: parcel.total, paymentStatus: "PAID" });
    },
  };
}
export type DeliveryService = ReturnType<typeof createDeliveryService>;
