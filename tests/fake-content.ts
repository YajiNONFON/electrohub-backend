import type { ContentRepository } from "../src/domain/content/content.repository.js";

export function createFakeContent(): ContentRepository {
  return {
    banners: async () => [], createBanner: async (data) => data, updateBanner: async (_id, data) => data, deleteBanner: async () => {},
    articles: async () => [], findArticle: async (slug) => (slug === "draft" ? { id: "a1", slug, title: "Draft", published: false } : null),
    createArticle: async (data) => data, updateArticle: async (_id, data) => data, deleteArticle: async () => {},
  };
}
