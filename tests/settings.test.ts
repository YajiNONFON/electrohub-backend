import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createFakes } from "./fakes.js";

const app = createApp(createFakes());
const admin = { Authorization: "Bearer admin" };
const post = (path: string, body: object) => request(app).post(`/api/v1/admin/${path}`).set(admin).send(body);

describe("settings", () => {
  it("is closed to anonymous users and customers", async () => {
    expect((await request(app).get("/api/v1/admin/settings")).status).toBe(401);
    expect((await request(app).get("/api/v1/admin/team").set({ Authorization: "Bearer buyer" })).status).toBe(403);
  });

  it("forces the payment timing of cash on delivery", async () => {
    const res = await post("rules", { name: "COD", mode: "COD", payBefore: true, methodIds: ["momo"], active: true });
    expect(res.body).toMatchObject({ payBefore: false, payAfter: true });
  });

  it("rejects an active rule without a known payment method", async () => {
    expect((await post("rules", { name: "X", mode: "PREPAID", methodIds: [], active: true })).status).toBe(400);
    expect((await post("rules", { name: "X", mode: "PREPAID", methodIds: ["nope"] })).status).toBe(400);
  });

  it("ends a promotion at the end of the day in the store time zone", async () => {
    const res = await post("promotions", { code: "welcome", rate: 10, endsOn: "2026-12-31" });
    expect(res.body).toMatchObject({ code: "WELCOME", endsAt: "2026-12-31T22:59:59.999Z" });
  });

  it("never grants a permission the caller does not hold", async () => {
    expect((await post("members", { name: "A", email: "a@example.test", roleId: "power" })).status).toBe(403);
    expect((await post("members", { name: "B", email: "B@example.test", roleId: "stock" })).body.email).toBe("b@example.test");
  });
});
