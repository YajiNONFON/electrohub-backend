import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createCloudinaryUpload } from "../src/domain/content/storage.js";

const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
afterEach(() => vi.unstubAllGlobals());

describe("Cloudinary upload", () => {
  it("signs the request without sending the secret", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ secure_url: "https://res.cloudinary.com/demo/a.png" })));
    vi.stubGlobal("fetch", fetch);
    const url = await createCloudinaryUpload({ cloudName: "demo", apiKey: "key", apiSecret: "secret" })(png);
    const form = fetch.mock.calls[0]![1].body as FormData;
    const expected = createHash("sha1").update(`folder=electrohub&timestamp=${form.get("timestamp")}secret`).digest("hex");
    expect(url).toBe("https://res.cloudinary.com/demo/a.png");
    expect(form.get("signature")).toBe(expected);
    expect([...form.values()]).not.toContain("secret");
  });

  it("is disabled without configuration", async () => {
    await expect(createCloudinaryUpload({})(png)).rejects.toMatchObject({ code: "UPLOADS_DISABLED" });
  });
});
