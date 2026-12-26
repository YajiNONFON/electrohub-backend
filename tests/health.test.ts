import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createFakes } from "./fakes.js";

const app = createApp(createFakes());

describe("API", () => {
  it("reports its health", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("returns a consistent 404", async () => {
    const res = await request(app).get("/unknown");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects malformed JSON without leaking details", async () => {
    const res = await request(app).post("/api/v1/health").set("Content-Type", "application/json").send("{");
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe("Invalid request");
  });
});
