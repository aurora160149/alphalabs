import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { COLUMN_SLUGS_SET } from "@/lib/content/column-categories";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import {
  compareForumFeedItem,
  corpusKeyToColumnSlug,
  corpusRowToForumPost,
  corpusWhereForForum,
  loadForumCategoryBriefMap,
  MAX_CORPUS_IN_FEED,
  MAX_POSTS_IN_MERGE,
} from "@/lib/forum-corpus";
import type { ForumPostItem } from "@/lib/forum-types";
import { forumPostExcerpt, parseForumFeedSource } from "@/lib/forum-types";
import { ensureForumColumnsInDb } from "@/lib/forum-ensure-columns";
import { logPrismaRouteError, prismaFailureMessage } from "@/lib/prisma-route-error";
import { requirePrisma } from "@/lib/prisma";

type CreatePostPayload = {
  title?: string;
  content?: string;
  categoryId?: string | null;
};

/**
 * 校验发帖请求参数并返回清洗后的数据（须指定专栏：可为数据库 id，或六个标准 slug 之一）。
 */
function validateCreatePostPayload(payload: CreatePostPayload): {
  title: string;
  content: string;
  categoryId: string;
} | null {
  const title = payload?.title?.trim();
  const content = payload?.content?.trim();
  const rawCategory = payload?.categoryId;
  const categoryId =
    typeof rawCategory === "string" && rawCategory.trim().length ? rawCategory.trim() : "";

  const isTitleOk = !!title?.length && title.length <= VALIDATION_LIMIT.POST_TITLE_MAX;
  const isContentOk = !!content?.length && content.length >= VALIDATION_LIMIT.POST_CONTENT_MIN;

  if (!isTitleOk || !isContentOk || !categoryId.length) {
    return null;
  }

  return { title, content, categoryId };
}

/**
 * 解析分页参数，超出范围时回退到默认值。
 */
function getPaginationParams(request: Request): { page: number; pageSize: number } {
  const url = new URL(request.url);
  const page = Number(url.searchParams.get("page"));
  const pageSize = Number(url.searchParams.get("pageSize"));

  const safePage =
    Number.isInteger(page) && page >= VALIDATION_LIMIT.PAGE_MIN && page <= VALIDATION_LIMIT.PAGE_MAX
      ? page
      : 1;
  const safePageSize =
    Number.isInteger(pageSize) &&
    pageSize >= VALIDATION_LIMIT.PAGE_SIZE_MIN &&
    pageSize <= VALIDATION_LIMIT.PAGE_SIZE_MAX
      ? pageSize
      : 10;

  return { page: safePage, pageSize: safePageSize };
}

/**
 * 处理创建帖子请求。
 */
export async function POST(request: Request) {
  try {
    const prisma = requirePrisma();
    await ensureForumColumnsInDb(prisma);
    const token = getBearerToken(request);
    const payloadFromToken = token ? await verifyUserToken(token) : null;

    if (!payloadFromToken?.userId) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const payload = (await request.json()) as CreatePostPayload;
    if (typeof payload?.categoryId !== "string" || !payload.categoryId.trim().length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.POST_CATEGORY_REQUIRED },
        { status: 400 },
      );
    }

    const validatedPayload = validateCreatePostPayload(payload);

    if (!validatedPayload) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const author = await prisma.user.findUnique({
      where: { id: payloadFromToken.userId },
      select: { id: true },
    });

    if (!author?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.AUTHOR_NOT_FOUND },
        { status: 404 },
      );
    }

    const rawCat = validatedPayload.categoryId;
    let category = await prisma.forumCategory.findUnique({
      where: { id: rawCat },
      select: { id: true, slug: true },
    });
    if (!category?.id && COLUMN_SLUGS_SET.has(rawCat)) {
      category = await prisma.forumCategory.findUnique({
        where: { slug: rawCat },
        select: { id: true, slug: true },
      });
    }
    if (!category?.id || !COLUMN_SLUGS_SET.has(category.slug)) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.POST_CATEGORY_REQUIRED },
        { status: 400 },
      );
    }

    const createdPost = await prisma.post.create({
      data: {
        title: validatedPayload.title,
        content: validatedPayload.content,
        authorId: payloadFromToken.userId,
        status: PostStatus.PUBLISHED,
        categoryId: category.id,
      },
      select: {
        id: true,
        title: true,
        content: true,
        status: true,
        isPinned: true,
        sourceUrl: true,
        createdAt: true,
        updatedAt: true,
        author: {
          select: { id: true, username: true, email: true },
        },
        category: {
          select: { id: true, slug: true, name: true },
        },
        _count: {
          select: { comments: true, likes: true, bookmarks: true, downvotes: true },
        },
      },
    });

    const data: ForumPostItem = {
      id: createdPost.id,
      title: createdPost.title,
      content: createdPost.content,
      status: createdPost.status,
      isPinned: createdPost.isPinned,
      sourceUrl: createdPost.sourceUrl,
      createdAt: createdPost.createdAt.toISOString(),
      updatedAt: createdPost.updatedAt.toISOString(),
      kind: "post",
      author: createdPost.author,
      category: createdPost.category,
      _count: createdPost._count,
    };

    return NextResponse.json({
      code: ApiCode.OK,
      data,
    });
  } catch (e) {
    logPrismaRouteError("posts POST", e);
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: prismaFailureMessage(e) },
      { status: 503 },
    );
  }
}

/**
 * 查询帖子列表，支持分页与作者信息。
 */
export async function GET(request: Request) {
  try {
    const prisma = requirePrisma();
    await ensureForumColumnsInDb(prisma);
    const { page, pageSize } = getPaginationParams(request);
    const skip = (page - 1) * pageSize;
    const url = new URL(request.url);
    const feedSource = parseForumFeedSource(url.searchParams.get("source"));
    const categorySlug = url.searchParams.get("category")?.trim();
    const q = url.searchParams.get("q")?.trim();

    const where = {
      status: PostStatus.PUBLISHED,
      ...(categorySlug?.length && categorySlug !== "all"
        ? { category: { slug: categorySlug } }
        : {}),
      ...(q?.length
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" as const } },
              { content: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const catBySlug = await loadForumCategoryBriefMap(prisma);
    const categoryIdBySlug = new Map(Array.from(catBySlug.entries()).map(([slug, b]) => [slug, b.id]));
    const corpusWhere = corpusWhereForForum(
      categorySlug && categorySlug !== "all" ? categorySlug : undefined,
      q,
      categoryIdBySlug,
    );

    const postSelect = {
      id: true,
      title: true,
      content: true,
      createdAt: true,
      isPinned: true,
      sourceUrl: true,
      author: {
        select: {
          id: true,
          username: true,
          email: true,
        },
      },
      category: {
        select: {
          id: true,
          slug: true,
          name: true,
        },
      },
      _count: {
        select: { comments: true, likes: true, bookmarks: true, downvotes: true },
      },
    } as const;

    const corpusSelect = {
      id: true,
      corpusKey: true,
      slug: true,
      title: true,
      bodyMd: true,
      sourceUrl: true,
      createdAt: true,
      updatedAt: true,
    } as const;

    type CorpusRow = {
      id: string;
      corpusKey: string;
      slug: string;
      title: string;
      bodyMd: string;
      sourceUrl: string;
      createdAt: Date;
      updatedAt: Date;
    };

    const listPreviewLen = VALIDATION_LIMIT.LIST_CONTENT_PREVIEW_CHARS;

    /**
     * 批量拉取全文库条目的评论数、收藏数（用于列表展示）。
     */
    async function loadCorpusEngagementMap(
      rows: Array<{ id: string }>,
    ): Promise<Map<string, { comments: number; bookmarks: number }>> {
      const ids = rows.map((r) => r.id);
      const map = new Map<string, { comments: number; bookmarks: number }>();
      if (!ids.length) {
        return map;
      }
      for (const id of ids) {
        map.set(id, { comments: 0, bookmarks: 0 });
      }
      const [commentGroups, bookmarkGroups] = await Promise.all([
        prisma.corpusComment.groupBy({
          by: ["corpusArticleId"],
          where: { corpusArticleId: { in: ids } },
          _count: { _all: true },
        }),
        prisma.corpusBookmark.groupBy({
          by: ["corpusArticleId"],
          where: { corpusArticleId: { in: ids } },
          _count: { _all: true },
        }),
      ]);
      for (const g of commentGroups) {
        const cur = map.get(g.corpusArticleId);
        if (cur) {
          cur.comments = g._count._all;
        }
      }
      for (const g of bookmarkGroups) {
        const cur = map.get(g.corpusArticleId);
        if (cur) {
          cur.bookmarks = g._count._all;
        }
      }
      return map;
    }

    function mapCorpusRowsToItems(
      rows: CorpusRow[],
      engagement: Map<string, { comments: number; bookmarks: number }>,
    ): ForumPostItem[] {
      const out: ForumPostItem[] = [];
      for (const row of rows) {
        const colSlug = corpusKeyToColumnSlug(row.corpusKey);
        const cat = colSlug ? catBySlug.get(colSlug) : undefined;
        if (cat) {
          const eg = engagement.get(row.id) ?? { comments: 0, bookmarks: 0 };
          const item = corpusRowToForumPost(row, cat, {
            comments: eg.comments,
            bookmarks: eg.bookmarks,
          });
          item.content = forumPostExcerpt(item.content, listPreviewLen);
          out.push(item);
        }
      }
      return out;
    }

    function mapPostRowToListItem(p: {
      id: string;
      title: string;
      content: string;
      createdAt: Date;
      isPinned: boolean;
      sourceUrl: string | null;
      author: { id: string; username: string | null; email: string | null };
      category: { id: string; slug: string; name: string } | null;
      _count: { comments: number; likes: number; bookmarks: number; downvotes: number };
    }): ForumPostItem {
      return {
        id: p.id,
        title: p.title,
        content: forumPostExcerpt(p.content, listPreviewLen),
        createdAt: p.createdAt.toISOString(),
        isPinned: p.isPinned,
        sourceUrl: p.sourceUrl,
        kind: "post" as const,
        author: p.author,
        category: p.category,
        _count: p._count,
      };
    }

    if (feedSource === "forum") {
      const [postTotal, postRows] = await Promise.all([
        prisma.post.count({ where }),
        prisma.post.findMany({
          where,
          orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
          skip,
          take: pageSize,
          select: postSelect,
        }),
      ]);
      const list: ForumPostItem[] = postRows.map(mapPostRowToListItem);
      return NextResponse.json({
        code: ApiCode.OK,
        data: {
          list,
          page,
          pageSize,
          total: postTotal,
          feedMeta: {
            source: "forum" as const,
            postTotal,
            corpusTotal: 0,
            postsInMerge: postRows.length,
            corpusInMerge: 0,
            feedMergeCapped: false,
          },
        },
      });
    }

    if (feedSource === "corpus") {
      const [corpusTotal, corpusRows] = await Promise.all([
        prisma.corpusArticle.count({ where: corpusWhere }),
        prisma.corpusArticle.findMany({
          where: corpusWhere,
          orderBy: { createdAt: "desc" },
          skip,
          take: pageSize,
          select: corpusSelect,
        }),
      ]);
      const engagement = await loadCorpusEngagementMap(corpusRows);
      const list = mapCorpusRowsToItems(corpusRows, engagement);
      return NextResponse.json({
        code: ApiCode.OK,
        data: {
          list,
          page,
          pageSize,
          total: corpusTotal,
          feedMeta: {
            source: "corpus" as const,
            postTotal: 0,
            corpusTotal,
            postsInMerge: 0,
            corpusInMerge: corpusRows.length,
            feedMergeCapped: false,
          },
        },
      });
    }

    const [corpusTotal, postTotal, corpusRows, postRows] = await Promise.all([
      prisma.corpusArticle.count({ where: corpusWhere }),
      prisma.post.count({ where }),
      prisma.corpusArticle.findMany({
        where: corpusWhere,
        orderBy: { createdAt: "desc" },
        take: MAX_CORPUS_IN_FEED,
        select: corpusSelect,
      }),
      prisma.post.findMany({
        where,
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: MAX_POSTS_IN_MERGE,
        select: postSelect,
      }),
    ]);

    const engagement = await loadCorpusEngagementMap(corpusRows);
    const corpusItems = mapCorpusRowsToItems(corpusRows, engagement);

    const postItems: ForumPostItem[] = postRows.map(mapPostRowToListItem);

    const merged = [...corpusItems, ...postItems].sort(compareForumFeedItem);
    const total = postTotal + corpusTotal;
    const list = merged.slice(skip, skip + pageSize);
    const postsInMerge = postRows.length;
    const corpusInMerge = corpusRows.length;
    const feedMergeCapped = postsInMerge < postTotal || corpusInMerge < corpusTotal;

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        list,
        page,
        pageSize,
        total,
        feedMeta: {
          source: "all" as const,
          postTotal,
          corpusTotal,
          postsInMerge,
          corpusInMerge,
          feedMergeCapped,
        },
      },
    });
  } catch (e) {
    logPrismaRouteError("posts GET", e);
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: prismaFailureMessage(e) },
      { status: 503 },
    );
  }
}
