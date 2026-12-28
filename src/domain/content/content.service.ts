import { AppError } from "../../shared/errors.js";
import type { ContentRepository } from "./content.repository.js";
import { articleBody, articleUpdate, bannerBody, bannerUpdate } from "./content.types.js";
import { detectImage, type Upload } from "./storage.js";

export const slugify = (title: string) => title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "article";

export function createContentService(repo: ContentRepository, upload: Upload) {
  return {
    async publicContent() {
      const [banners, articles] = await Promise.all([repo.banners(true), repo.articles(true)]);
      return { banners, articles };
    },
    async publicArticle(slug: string) {
      const article = await repo.findArticle(slug);
      if (!article?.published) throw new AppError(404, "ARTICLE_NOT_FOUND", "Article not found");
      return article;
    },
    banners: () => repo.banners(false),
    createBanner: (input: unknown) => repo.createBanner(bannerBody.parse(input)),
    updateBanner: (id: string, input: unknown) => repo.updateBanner(id, bannerUpdate.parse(input)),
    deleteBanner: (id: string) => repo.deleteBanner(id),
    articles: () => repo.articles(false),
    async createArticle(input: unknown) {
      const data = articleBody.parse(input);
      let slug = slugify(data.title);
      if (await repo.findArticle(slug)) slug = `${slug}-${Date.now().toString(36)}`;
      return repo.createArticle({ ...data, slug });
    },
    // The slug never changes, so published links keep working.
    updateArticle: (id: string, input: unknown) => repo.updateArticle(id, articleUpdate.parse(input)),
    deleteArticle: (id: string) => repo.deleteArticle(id),
    async upload(body: unknown) {
      if (!Buffer.isBuffer(body) || !detectImage(body)) throw new AppError(400, "INVALID_IMAGE", "Send a JPEG, PNG or WebP image");
      return { url: await upload(body) };
    },
  };
}
export type ContentService = ReturnType<typeof createContentService>;
