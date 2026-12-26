import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createFakes } from "./fakes.js";

let app: ReturnType<typeof createApp>;
beforeEach(() => { app = createApp(createFakes()); });
const admin = { Authorization: "Bearer admin" };
const body = { name: "Speaker", description: "Demo", price: 1000, brandId: "b1", subcategoryId: "s1" };

describe("public catalog", () => {
  it("hides inactive products and stock quantities", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({ reference: "EH-0001", inStock: true });
    expect(res.body.items[0]).not.toHaveProperty("stock");
    expect((await request(app).get("/api/v1/products/EH-0002")).status).toBe(404);
  });

  it("validates query parameters", async () => {
    expect((await request(app).get("/api/v1/products?limit=500")).status).toBe(400);
  });
});

describe("catalog management", () => {
  it("is closed to anonymous users and customers", async () => {
    expect((await request(app).post("/api/v1/admin/products").send(body)).status).toBe(401);
    expect((await request(app).post("/api/v1/admin/products").set({ Authorization: "Bearer buyer" }).send(body)).status).toBe(403);
  });

  it("creates a product", async () => {
    const res = await request(app).post("/api/v1/admin/products").set(admin).send(body);
    expect(res.status).toBe(201);
  });

  it("rejects a promotional price that is not lower, even on partial update", async () => {
    const res = await request(app).patch("/api/v1/admin/products/EH-0001").set(admin).send({ promoPrice: 30000 });
    expect(res.body.error.code).toBe("INVALID_PROMO_PRICE");
  });

  it("does not allow editing stock directly", async () => {
    const res = await request(app).patch("/api/v1/admin/products/EH-0001").set(admin).send({ stock: 99 });
    expect(res.status).toBe(400);
  });

  it("archives instead of deleting", async () => {
    expect((await request(app).delete("/api/v1/admin/products/EH-0001").set(admin)).status).toBe(204);
    expect((await request(app).get("/api/v1/products/EH-0001")).status).toBe(404);
    expect((await request(app).get("/api/v1/admin/products").set(admin)).body.total).toBe(2);
  });
});
