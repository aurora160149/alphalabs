import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

/**
 * 爬虫规则；生产环境请设置 NEXT_PUBLIC_SITE_URL 以便 sitemap 绝对地址正确。
 */
export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    ...(base ? { sitemap: `${base}/sitemap.xml` } : {}),
  };
}
