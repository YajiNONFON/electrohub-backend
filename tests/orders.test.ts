import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { checkAppointment, nextStatuses } from "../src/domain/orders/order.rules.js";
import { createFakes } from "./fakes.js";

let app: ReturnType<typeof createApp>;
beforeEach(() => { app = createApp(createFakes()); });
const admin = { Authorization: "Bearer admin" };
const order = { items: [{ reference: "EH-0001", quantity: 2 }], ruleId: "cod", paymentMethodId: "momo", zone: "Cotonou", address: "Demo street", contact: { name: "Buyer", phone: "+229 01 00 00 00" } };
const place = (body: object = order) => request(app).post("/api/v1/orders").send(body);
const status = (value: string) => request(app).patch("/api/v1/admin/orders/1/status").set(admin).send({ status: value });
const pay = (amount: number) => request(app).post("/api/v1/admin/orders/1/payments").set(admin).send({ amount });

describe("checkout", () => {
  it("computes every amount on the server", async () => {
    const res = await place({ ...order, promoCode: "welcome" });
    expect(res.body).toMatchObject({ total: 47000, discount: 5000, deliveryFee: 2000, dueNow: 2000 });
  });

  it("refuses client prices, unknown methods and offline advance payment", async () => {
    expect((await place({ ...order, total: 1 })).status).toBe(400);
    expect((await place({ ...order, ruleId: "prepaid", paymentMethodId: "cash" })).status).toBe(400);
    expect((await place({ ...order, paymentMethodId: "cash" })).status).toBe(400);
  });

  it("charges the whole amount before a prepaid delivery", async () => {
    expect((await place({ ...order, ruleId: "prepaid" })).body.dueNow).toBe(52000);
  });
});

describe("order lifecycle", () => {
  it("requires the delivery fee before confirmation and full payment before delivery", async () => {
    await place();
    expect((await status("CONFIRMED")).body.error.code).toBe("PAYMENT_REQUIRED");
    await pay(2000);
    expect((await status("CONFIRMED")).status).toBe(200);
    await status("PREPARING");
    await status("SHIPPED");
    expect((await status("DELIVERED")).status).toBe(409);
    await pay(50000);
    expect((await status("DELIVERED")).status).toBe(200);
  });

  it("rejects impossible transitions and overpayment", async () => {
    await place();
    expect((await status("DELIVERED")).body.error.code).toBe("INVALID_TRANSITION");
    expect((await pay(999999)).status).toBe(400);
    expect(nextStatuses("CANCELLED", "COD")).toEqual([]);
  });

  it("is closed to customers and hides other people's orders", async () => {
    await place();
    const buyer = { Authorization: "Bearer buyer" };
    expect((await request(app).get("/api/v1/admin/orders").set(buyer)).status).toBe(403);
    await request(app).post("/api/v1/me/customer").set(buyer).send({ name: "Buyer" });
    expect((await request(app).post("/api/v1/me/orders/1/cancel").set(buyer)).status).toBe(404);
  });

  it("checks pickup opening hours in the store time zone", () => {
    const pickup = { days: ["Lundi"], from: "09:00", to: "18:00", capacity: 1, timezone: "Africa/Porto-Novo" };
    const now = new Date("2026-12-27T00:00:00Z");
    expect(() => checkAppointment(new Date("2026-12-28T10:00:00+01:00"), pickup, now)).not.toThrow();
    expect(() => checkAppointment(new Date("2026-12-28T20:00:00+01:00"), pickup, now)).toThrow();
  });
});
