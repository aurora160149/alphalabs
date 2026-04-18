import type { MetadataRoute } from "next";
import { COLUMN_SLUGS } from "@/lib/content/column-categories";
import { forumDiscussCanonicalPath, forumLibraryCanonicalPath } from "@/lib/forum-routes";
import { getSiteUrl } from "@/lib/site-url";

/**
 * 静态可达的主要路由；未枚举全部博客 slug 与动态帖子，避免构建期依赖数据库。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  if (!base) {
    return [];
  }

  const staticPaths = ["", "/blog", "/forum", "/columns", "/discuss"] as const;
  const entries: MetadataRoute.Sitemap = staticPaths.map((path) => ({
    url: `${base}${path || "/"}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : "daily",
    priority: path === "" ? 1 : 0.85,
  }));

  for (const slug of COLUMN_SLUGS) {
    entries.push({
      url: `${base}${forumDiscussCanonicalPath(slug)}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    });
    entries.push({
      url: `${base}${forumLibraryCanonicalPath(slug)}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    });
    entries.push({
      url: `${base}/blog/column/${slug}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.75,
    });
  }

  return entries;
}
