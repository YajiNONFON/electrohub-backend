import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { summarize } from "../src/domain/dashboard/overview.calc.js";
import { createFakes } from "./fakes.js";

const app = createApp(createFakes());
const admin = { Authorization: "Bearer admin" };
const post = (path: string, body: object) => request(app).post(`/api/v1/admin/${path}`).set(admin).send(body);

describe("back office", () => {
  it("is closed to customers", async () => {
    for (const path of ["customers", "stock/alerts", "dashboard/overview"]) {
      expect((await request(app).get(`/api/v1/admin/${path}`).set({ Authorization: "Bearer buyer" })).status).toBe(403);
    }
  });

  it("creates a customer with a name only", async () => {
    expect((await post("customers", { name: "Demo Buyer" })).body).toMatchObject({ name: "Demo Buyer", phone: null });
  });

  it("requires a reason and never goes below zero", async () => {
    expect((await post("stock/adjustments", { reference: "EH-0001", quantity: -1, note: "" })).status).toBe(400);
    expect((await post("stock/adjustments", { reference: "EH-0001", quantity: -4, note: "Damaged" })).status).toBe(409);
    expect((await post("stock/adjustments", { reference: "EH-0001", quantity: -3, note: "Damaged" })).body.stock).toBe(0);
  });

  it("keeps a brand that is still used", async () => {
    expect((await request(app).delete("/api/v1/admin/brands/used").set(admin)).body.error.code).toBe("IN_USE");
  });

  it("summarizes sales by month, category and source", () => {
    const result = summarize(
      [{ createdAt: new Date("2026-12-31T23:30:00Z"), discount: 100, source: "DASHBOARD", channel: "WhatsApp", customerId: "c", customerName: "C", items: [{ productId: "p", name: "P", category: "Audio", unitPrice: 500, quantity: 2 }] }],
      2027, "Africa/Porto-Novo", new Date("2027-01-02T00:00:00Z"),
    );
    // 23:30 UTC on December 31 is already January in Benin.
    expect(result.months[0]).toEqual({ Audio: 900 });
    expect(result).toMatchObject({ revenue: 900, orders: 1, sources: { WhatsApp: { orders: 1, revenue: 900 } } });
  });
});
