import { Buffer } from "node:buffer";
import type { Prisma } from "@prisma/client";
import { COLUMN_CATEGORIES, COLUMN_SLUGS } from "@/lib/content/column-categories";
import type { ForumCategoryBrief, ForumPostItem } from "@/lib/forum-types";

/** 社区列表中的虚拟帖子 id 前缀（正文来自 CorpusArticle） */
export const CORPUS_VIRTUAL_PREFIX = "corpus:";

/** 与帖子合并分页时，单次最多拉取的文库条数 */
export const MAX_CORPUS_IN_FEED = 500;

/** 与文库合并时，单次最多参与排序的帖子数（超出部分当前页不展示） */
export const MAX_POSTS_IN_MERGE = 1200;

/**
 * 将文库条目编码为社区接口使用的虚拟 postId（可放在 /forum?post= 与 /api/posts/:id）。
 */
export function encodeCorpusVirtualPostId(corpusKey: string, slug: string): string {
  const payload = JSON.stringify({ corpusKey, slug });
  return CORPUS_VIRTUAL_PREFIX + Buffer.from(payload, "utf8").toString("base64url");
}

/**
 * 解析虚拟 postId；非文库格式返回 null。
 */
export function decodeCorpusVirtualPostId(postId: string): { corpusKey: string; slug: string } | null {
  const t = postId?.trim();
  if (!t?.startsWith(CORPUS_VIRTUAL_PREFIX)) {
    return null;
  }
  const b64 = t.slice(CORPUS_VIRTUAL_PREFIX.length);
  try {
    const json = Buffer.from(b64, "base64url").toString("utf8");
    const o = JSON.parse(json) as { corpusKey?: unknown; slug?: unknown };
    if (typeof o.corpusKey === "string" && typeof o.slug === "string" && o.corpusKey && o.slug) {
      return { corpusKey: o.corpusKey, slug: o.slug };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * 专栏 slug → 对应的 CorpusArticle.corpusKey（无则 null）。
 */
export function columnSlugToCorpusKey(columnSlug: string): string | null {
  const hit = COLUMN_CATEGORIES.find((c) => c.slug === columnSlug);
  return hit?.corpusKey?.trim() || null;
}

/**
 * corpusKey → 所属社区专栏 slug。
 */
export function corpusKeyToColumnSlug(corpusKey: string): string | null {
  const hit = COLUMN_CATEGORIES.find((c) => c.corpusKey === corpusKey);
  return hit?.slug ?? null;
}

type CorpusListRow = {
  corpusKey: string;
  slug: string;
  title: string;
  bodyMd: string;
  sourceUrl: string;
  createdAt: Date;
  updatedAt: Date;
};

/** 列表/详情中全文库条目的互动计数（点赞/踩固定为 0） */
export type CorpusEngagementCounts = {
  comments?: number;
  bookmarks?: number;
};

/**
 * 将 Corpus 行转为与帖子列表一致的 ForumPostItem（点赞/踩为 0；评论与收藏可来自 engagement）。
 */
export function corpusRowToForumPost(
  row: CorpusListRow,
  category: ForumCategoryBrief,
  engagement?: CorpusEngagementCounts,
): ForumPostItem {
  const comments = engagement?.comments ?? 0;
  const bookmarks = engagement?.bookmarks ?? 0;
  return {
    id: encodeCorpusVirtualPostId(row.corpusKey, row.slug),
    title: row.title,
    content: row.bodyMd,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    isPinned: false,
    sourceUrl: row.sourceUrl,
    kind: "corpus",
    corpusReaderHref: `/reader/${encodeURIComponent(row.corpusKey)}?s=${encodeURIComponent(row.slug)}`,
    author: { id: "__corpus__", username: "全文库" },
    category,
    _count: { comments, likes: 0, bookmarks, downvotes: 0 },
  };
}

/**
 * 构建文库筛选条件（某专栏无绑定 corpus 时返回永假条件）。
 * `categoryIdBySlug` 来自数据库 ForumCategory，与 `forumCategoryId` 外键一致；未迁移数据仍可按 corpusKey 命中。
 */
export function corpusWhereForForum(
  categorySlug: string | undefined,
  q: string | undefined,
  categoryIdBySlug?: Map<string, string>,
): Prisma.CorpusArticleWhereInput {
  let base: Prisma.CorpusArticleWhereInput = {};
  if (categorySlug && categorySlug !== "all") {
    const ck = columnSlugToCorpusKey(categorySlug);
    if (!ck) {
      base = { AND: [{ corpusKey: "__none__" }, { slug: "__none__" }] };
    } else {
      const cid = categoryIdBySlug?.get(categorySlug);
      base =
        cid != null
          ? {
              OR: [{ forumCategoryId: cid }, { AND: [{ forumCategoryId: null }, { corpusKey: ck }] }],
            }
          : { corpusKey: ck };
    }
  }
  const trimmed = q?.trim();
  if (!trimmed?.length) {
    return base;
  }
  const search: Prisma.CorpusArticleWhereInput = {
    OR: [
      { title: { contains: trimmed, mode: "insensitive" } },
      { bodyMd: { contains: trimmed, mode: "insensitive" } },
    ],
  };
  if (Object.keys(base).length === 0) {
    return search;
  }
  return { AND: [base, search] };
}

/**
 * 合并列表排序：置顶帖优先，其余按创建时间倒序。
 */
export function compareForumFeedItem(a: ForumPostItem, b: ForumPostItem): number {
  const ap = (a.isPinned ? 1 : 0) - (b.isPinned ? 1 : 0);
  if (ap !== 0) {
    return -ap;
  }
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * 加载当前六个专栏 id，供文库条目挂 category。
 */
export async function loadForumCategoryBriefMap(
  prisma: import("@prisma/client").PrismaClient,
): Promise<Map<string, ForumCategoryBrief>> {
  const rows = await prisma.forumCategory.findMany({
    where: { slug: { in: [...COLUMN_SLUGS] } },
    select: { id: true, slug: true, name: true },
  });
  return new Map(rows.map((c) => [c.slug, { id: c.id, slug: c.slug, name: c.name }]));
}
