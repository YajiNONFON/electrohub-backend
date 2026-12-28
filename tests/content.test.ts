import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { sign } from "../src/domain/content/storage.js";
import { createFakes } from "./fakes.js";

const app = createApp(createFakes());
const admin = { Authorization: "Bearer admin" };
const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const banner = { slot: "HERO", image: "/media/a.webp", color: "#72b306", kicker: "New", light: "Feel", strong: "sound", text: "Demo" };
const upload = (body: Buffer) => request(app).post("/api/v1/admin/uploads").set(admin).set("Content-Type", "image/png").send(body);

describe("content", () => {
  it("hides drafts from the public", async () => {
    expect((await request(app).get("/api/v1/articles/draft")).status).toBe(404);
  });

  it("rejects dangerous links", async () => {
    const res = await request(app).post("/api/v1/admin/banners").set(admin).send({ ...banner, image: "javascript:alert(1)" });
    expect(res.status).toBe(400);
  });

  it("builds a readable slug", async () => {
    const res = await request(app).post("/api/v1/admin/articles").set(admin)
      .send({ tag: "Guide", title: "Écouter sans fil", intro: "Intro", image: "/media/a.webp", sections: [{ title: "A", text: "B" }] });
    expect(res.body).toMatchObject({ slug: "ecouter-sans-fil", published: false });
  });

  it("signs uploads with sorted parameters", () => {
    expect(sign({ timestamp: "1", folder: "a" }, "s")).toBe(sign({ folder: "a", timestamp: "1" }, "s"));
    expect(sign({ folder: "a" }, "s")).not.toBe(sign({ folder: "a" }, "other"));
  });

  it("accepts real images only, from team members only", async () => {
    expect((await upload(png)).status).toBe(201);
    expect((await upload(Buffer.from("<svg onload=alert(1)></svg>"))).status).toBe(400);
    expect((await request(app).post("/api/v1/admin/uploads").set("Content-Type", "image/png").send(png)).status).toBe(401);
  });
});
