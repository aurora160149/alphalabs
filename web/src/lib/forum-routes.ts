import { COLUMN_SLUGS_SET, type ColumnSlug } from "@/lib/content/column-categories";

/**
 * 校验动态路由段是否为合法专栏 slug。
 */
export function parseColumnSlugParam(raw: string | undefined): ColumnSlug | null {
  const s = raw?.trim() ?? "";
  if (!COLUMN_SLUGS_SET.has(s)) {
    return null;
  }
  return s as ColumnSlug;
}

/**
 * 语义化路径：某主题下的社区讨论（服务端再 302 到带 query 的 /forum，避免维护两套页面）。
 */
export function forumDiscussCanonicalPath(slug: ColumnSlug): string {
  return `/forum/discuss/${slug}`;
}

/**
 * 语义化路径：某主题下的全文库列表。
 */
export function forumLibraryCanonicalPath(slug: ColumnSlug): string {
  return `/forum/library/${slug}`;
}
