import type { PrismaClient } from "../../generated/prisma/client.js";
import type { ArticleData, ArticleRecord, BannerData } from "./content.types.js";

export interface ContentRepository {
  banners(activeOnly: boolean): Promise<unknown[]>;
  createBanner(data: BannerData): Promise<unknown>;
  updateBanner(id: string, data: Partial<BannerData>): Promise<unknown>;
  deleteBanner(id: string): Promise<void>;
  articles(publishedOnly: boolean): Promise<unknown[]>;
  findArticle(slug: string): Promise<ArticleRecord | null>;
  createArticle(data: ArticleData): Promise<unknown>;
  updateArticle(id: string, data: Partial<ArticleData>): Promise<unknown>;
  deleteArticle(id: string): Promise<void>;
}

export function createContentRepository(db: PrismaClient): ContentRepository {
  return {
    banners: (activeOnly) => db.banner.findMany({ where: activeOnly ? { active: true } : {}, orderBy: [{ slot: "asc" }, { position: "asc" }] }),
    createBanner: (data) => db.banner.create({ data }),
    updateBanner: (id, data) => db.banner.update({ where: { id }, data }),
    async deleteBanner(id) { await db.banner.delete({ where: { id } }); },
    articles: (publishedOnly) => db.article.findMany({ where: publishedOnly ? { published: true } : {}, orderBy: { createdAt: "desc" }, omit: publishedOnly ? { sections: true } : {} }),
    findArticle: (slug) => db.article.findUnique({ where: { slug } }),
    createArticle: (data) => db.article.create({ data }),
    updateArticle: (id, data) => db.article.update({ where: { id }, data }),
    async deleteArticle(id) { await db.article.delete({ where: { id } }); },
  };
}
