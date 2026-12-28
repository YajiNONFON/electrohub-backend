import { z } from "zod";

const text = z.string().trim().min(1).max(200);
// Only https links or files served by the storefront: no javascript: or data: URLs.
const media = z.string().max(2000).regex(/^(https:\/\/[^\s]+|\/media\/[A-Za-z0-9._-]+)$/, "Use an https URL or a /media/ path");

const bannerFields = {
  slot: z.enum(["HERO", "MIDDLE"]), image: media, video: media.nullable(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  kicker: text, light: text, strong: text, text, dark: z.boolean(), active: z.boolean(), position: z.number().int().min(0).max(100),
};
export const bannerBody = z.strictObject({ ...bannerFields, video: bannerFields.video.default(null), dark: bannerFields.dark.default(false), active: bannerFields.active.default(true), position: bannerFields.position.default(0) });
export const bannerUpdate = z.strictObject(bannerFields).partial();

const articleFields = {
  tag: text, title: text, intro: z.string().trim().min(1).max(500), image: media, published: z.boolean(),
  sections: z.array(z.strictObject({ title: text, text: z.string().trim().min(1).max(5000) })).min(1).max(20),
};
export const articleBody = z.strictObject({ ...articleFields, published: articleFields.published.default(false) });
export const articleUpdate = z.strictObject(articleFields).partial();

export type BannerData = z.infer<typeof bannerBody>;
export type ArticleData = z.infer<typeof articleBody> & { slug: string };
export interface ArticleRecord extends ArticleDataBase { id: string; slug: string }
interface ArticleDataBase { title: string; published: boolean }
