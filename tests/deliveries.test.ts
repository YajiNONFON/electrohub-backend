import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createFakes } from "./fakes.js";

let app: ReturnType<typeof createApp>;
beforeEach(() => { app = createApp(createFakes()); });
const admin = { Authorization: "Bearer admin" };
const act = (action: string, body: object = {}) => request(app).post(`/api/v1/admin/orders/1/${action}`).set(admin).send(body);

describe("deliveries", () => {
  it("assigns, then delivers and cashes in at once", async () => {
    expect((await act("assign", { courierId: "k1" })).body).toMatchObject({ status: "SHIPPED", deliveryStatus: "IN_TRANSIT" });
    const res = await act("handover", { collectedAmount: 45000 });
    expect(res.body).toMatchObject({ status: "DELIVERED", paidAmount: 47000, paymentStatus: "PAID" });
    expect((await act("handover", { collectedAmount: 0 })).status).toBe(409);
  });

  it("refuses a wrong amount", async () => {
    await act("assign", { courierId: "k1" });
    expect((await act("handover", { collectedAmount: 1000 })).body.error.code).toBe("WRONG_AMOUNT");
  });

  it("records a failure with its reason and retries", async () => {
    await act("assign", { courierId: "k1" });
    expect((await act("failure", { reason: "Buyer absent" })).body.deliveryStatus).toBe("FAILED");
    expect((await act("handover", { collectedAmount: 45000 })).status).toBe(409);
    expect((await act("retry")).body.deliveryStatus).toBe("IN_TRANSIT");
  });

  it("is closed to customers and unknown couriers", async () => {
    expect((await request(app).get("/api/v1/admin/deliveries").set({ Authorization: "Bearer buyer" })).status).toBe(403);
    expect((await act("assign", { courierId: "nobody" })).status).toBe(400);
  });
});
