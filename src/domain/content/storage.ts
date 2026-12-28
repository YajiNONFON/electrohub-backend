import { createHash } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../shared/errors.js";

export type Upload = (file: Buffer) => Promise<string>;

/** Trusts the file content, never the declared type or name. */
export function detectImage(file: Buffer) {
  if (file.length > 12 && file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { type: "image/jpeg", ext: "jpg" };
  if (file.length > 12 && file.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "image/png", ext: "png" };
  if (file.length > 12 && file.toString("ascii", 0, 4) === "RIFF" && file.toString("ascii", 8, 12) === "WEBP") return { type: "image/webp", ext: "webp" };
  return null;
}

/** Cloudinary signature: parameters sorted by name, followed by the API secret. */
export function sign(params: Record<string, string>, secret: string) {
  const payload = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join("&");
  return createHash("sha1").update(payload + secret).digest("hex");
}

export interface CloudinaryConfig { cloudName?: string; apiKey?: string; apiSecret?: string }
const response = z.object({ secure_url: z.url() });

// Files live in Cloudinary; the database only keeps their URL.
export function createCloudinaryUpload({ cloudName, apiKey, apiSecret }: CloudinaryConfig, folder = "electrohub"): Upload {
  return async (file) => {
    if (!cloudName || !apiKey || !apiSecret) throw new AppError(503, "UPLOADS_DISABLED", "Image uploads are not configured");
    const image = detectImage(file)!;
    const params = { folder, timestamp: String(Math.floor(Date.now() / 1000)) };
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(file)], { type: image.type }), `upload.${image.ext}`);
    for (const [key, value] of Object.entries(params)) form.set(key, value);
    form.set("api_key", apiKey);
    form.set("signature", sign(params, apiSecret));
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, { method: "POST", body: form, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new AppError(502, "UPLOAD_FAILED", "The image could not be stored");
    return response.parse(await res.json()).secure_url;
  };
}
