import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { marginReport, startOfDay } from "../src/domain/reports/report.calc.js";
import { createFakes } from "./fakes.js";

const app = createApp(createFakes());
const admin = { Authorization: "Bearer admin" };
const period = "from=2026-12-01&to=2026-12-31";

describe("margins", () => {
  it("uses the weighted average cost, expenses and discounts", async () => {
    const res = await request(app).get(`/api/v1/admin/reports/margins?${period}`).set(admin);
    expect(res.body.totals).toMatchObject({ quantity: 2, revenue: 500, cost: 320, gain: 180, margin: 0.36 });
  });

  it("leaves products without a purchase out of the gain", () => {
    const { totals } = marginReport([{ discount: 0, items: [{ productId: "x", name: "X", unitPrice: 50, unitCost: null, quantity: 1 }] }], []);
    expect(totals).toMatchObject({ revenue: 50, gain: 0, margin: null, productsWithoutCost: 1 });
  });

  it("exports CSV without spreadsheet formulas", async () => {
    const res = await request(app).get(`/api/v1/admin/reports/margins?${period}&format=csv`).set(admin);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.text).toContain(`"'=Headphones"`);
  });

  it("starts days in the store time zone", () => {
    expect(startOfDay("2026-12-27", "Africa/Porto-Novo").toISOString()).toBe("2026-12-26T23:00:00.000Z");
  });

  it("protects costs and validates purchases", async () => {
    expect((await request(app).get(`/api/v1/admin/reports/margins?${period}`)).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/purchases").set({ Authorization: "Bearer buyer" })).status).toBe(403);
    const body = { reference: "EH-0001", quantity: 5, unitPrice: 100, date: "2026-12-27" };
    expect((await request(app).post("/api/v1/admin/purchases").set(admin).send(body)).status).toBe(201);
    expect((await request(app).post("/api/v1/admin/purchases").set(admin).send({ ...body, quantity: 0 })).status).toBe(400);
  });
});
