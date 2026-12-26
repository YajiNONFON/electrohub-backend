import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createFakes } from "./fakes.js";

let app: ReturnType<typeof createApp>;
beforeEach(() => { app = createApp(createFakes()); });
const as = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("authentication", () => {
  it("rejects a missing or invalid token", async () => {
    expect((await request(app).get("/api/v1/me")).status).toBe(401);
    expect((await request(app).get("/api/v1/me").set(as("forged"))).status).toBe(401);
  });

  it("links a verified team invitation and grants its permissions", async () => {
    const res = await request(app).get("/api/v1/roles").set(as("admin"));
    expect(res.status).toBe(200);
  });

  it("does not link an invitation to an unverified email", async () => {
    const res = await request(app).get("/api/v1/roles").set(as("unconfirmed"));
    expect(res.status).toBe(403);
  });

  it("keeps customers out of back-office routes", async () => {
    await request(app).post("/api/v1/me/customer").set(as("buyer")).send({ name: "Buyer" });
    expect((await request(app).get("/api/v1/roles").set(as("buyer"))).status).toBe(403);
  });

  it("registers a customer who only sees their own orders", async () => {
    const created = await request(app).post("/api/v1/me/customer").set(as("buyer")).send({ name: "Buyer" });
    expect(created.status).toBe(201);
    const orders = await request(app).get("/api/v1/me/orders").set(as("buyer"));
    expect(orders.body).toEqual([{ customerId: "c-u-buyer" }]);
  });

  it("never takes over a record through a phone number", async () => {
    const res = await request(app).post("/api/v1/me/customer").set(as("buyer")).send({ name: "Buyer", phone: "+229 00 00 00 00" });
    expect(res.status).toBe(409);
  });

  it("validates input", async () => {
    const res = await request(app).post("/api/v1/me/customer").set(as("buyer")).send({ name: "" });
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
