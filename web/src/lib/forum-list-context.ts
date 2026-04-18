import { COLUMN_SLUGS_SET } from "@/lib/content/column-categories";
import type { ForumFeedSource } from "@/lib/forum-types";
import { parseForumFeedSource } from "@/lib/forum-types";

/**
 * 从查询串解析当前专栏筛选（与 /forum 一致）。
 */
export function categorySlugFromSearchParams(sp: URLSearchParams): string {
  const c = sp.get("category")?.trim();
  if (!c || c === "all") {
    return "all";
  }
  return COLUMN_SLUGS_SET.has(c) ? c : "all";
}

/**
 * /forum 列表页完整路径（保留搜索词，便于侧栏在切换专栏时不断档）。
 */
export function forumHubPath(categorySlug: string, q: string, feedSource: ForumFeedSource): string {
  const qs = forumListQuerySuffix(categorySlug, q, feedSource);
  return qs ? `/forum${qs}` : "/forum";
}

/**
 * 生成列表页查询后缀（?category=&q=&source=），用于帖子详情页带回列表上下文。
 */
export function forumListQuerySuffix(categorySlug: string, q: string, feedSource: ForumFeedSource): string {
  const p = new URLSearchParams();
  if (categorySlug !== "all") {
    p.set("category", categorySlug);
  }
  if (q.trim()) {
    p.set("q", q.trim());
  }
  if (feedSource !== "all") {
    p.set("source", feedSource);
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * 帖子独立页路径（含列表上下文查询参数）。
 */
export function forumPostPagePath(postId: string, categorySlug: string, q: string, feedSource: ForumFeedSource): string {
  const qs = forumListQuerySuffix(categorySlug, q, feedSource);
  return `/forum/post/${encodeURIComponent(postId)}${qs}`;
}

/**
 * 从详情页当前查询还原 /forum 列表地址。
 */
export function forumHubPathFromPostQuery(sp: URLSearchParams): string {
  const cat = categorySlugFromSearchParams(sp);
  const q = sp.get("q")?.trim() ?? "";
  const src = parseForumFeedSource(sp.get("source"));
  const qs = forumListQuerySuffix(cat, q, src);
  return qs ? `/forum${qs}` : "/forum";
}
