import { NextResponse } from "next/server";
import { PostStatus, UserRole } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import {
  corpusKeyToColumnSlug,
  corpusRowToForumPost,
  decodeCorpusVirtualPostId,
  loadForumCategoryBriefMap,
} from "@/lib/forum-corpus";
import { ensureForumColumnsInDb } from "@/lib/forum-ensure-columns";
import { requirePrisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    postId: string;
  }>;
};

type UpdatePostPayload = {
  title?: string;
  content?: string;
};

/**
 * 提取并校验路由参数。
 */
async function getSafePostId(context: RouteContext): Promise<string | null> {
  const { postId } = await context.params;
  const safePostId = postId?.trim();

  return safePostId?.length ? safePostId : null;
}

/**
 * 根据请求头获取当前登录用户。
 */
async function getCurrentUser(request: Request): Promise<{ id: string; role: UserRole } | null> {
  const prisma = requirePrisma();
  const token = getBearerToken(request);
  const tokenPayload = token ? await verifyUserToken(token) : null;

  if (!tokenPayload?.userId) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: tokenPayload.userId },
    select: {
      id: true,
      role: true,
    },
  });
}

/**
 * 校验帖子更新参数并返回清洗后的数据。
 */
function validateUpdatePostPayload(payload: UpdatePostPayload): { title: string; content: string } | null {
  const title = payload?.title?.trim();
  const content = payload?.content?.trim();
  const isTitleOk = !!title?.length && title.length <= VALIDATION_LIMIT.POST_TITLE_MAX;
  const isContentOk = !!content?.length && content.length >= VALIDATION_LIMIT.POST_CONTENT_MIN;

  if (!isTitleOk || !isContentOk) {
    return null;
  }

  return { title, content };
}

/**
 * 查询帖子最小权限信息。
 */
async function getPostPermissionInfo(postId: string): Promise<{ id: string; authorId: string } | null> {
  const prisma = requirePrisma();
  return prisma.post.findFirst({
    where: {
      id: postId,
      status: PostStatus.PUBLISHED,
    },
    select: {
      id: true,
      authorId: true,
    },
  });
}

/**
 * 查询帖子详情。
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const safePostId = await getSafePostId(context);

    if (!safePostId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const corpusParsed = decodeCorpusVirtualPostId(safePostId);
    if (corpusParsed) {
      await ensureForumColumnsInDb(prisma);
      const token = getBearerToken(request);
      const tokenPayload = token ? await verifyUserToken(token) : null;
      const viewerId = tokenPayload?.userId;

      const row = await prisma.corpusArticle.findUnique({
        where: {
          corpusKey_slug: { corpusKey: corpusParsed.corpusKey, slug: corpusParsed.slug },
        },
        select: {
          id: true,
          corpusKey: true,
          slug: true,
          title: true,
          bodyMd: true,
          sourceUrl: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      if (!row) {
        return NextResponse.json(
          { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
          { status: 404 },
        );
      }
      const colSlug = corpusKeyToColumnSlug(row.corpusKey);
      const catBySlug = await loadForumCategoryBriefMap(prisma);
      const cat = colSlug ? catBySlug.get(colSlug) : undefined;
      if (!cat) {
        return NextResponse.json(
          { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
          { status: 404 },
        );
      }

      const [commentCount, bookmarkCount, bookmarkRow] = await Promise.all([
        prisma.corpusComment.count({ where: { corpusArticleId: row.id } }),
        prisma.corpusBookmark.count({ where: { corpusArticleId: row.id } }),
        viewerId?.length
          ? prisma.corpusBookmark.findUnique({
              where: {
                corpusArticleId_userId: { corpusArticleId: row.id, userId: viewerId },
              },
              select: { id: true },
            })
          : Promise.resolve(null),
      ]);

      const item = corpusRowToForumPost(row, cat, {
        comments: commentCount,
        bookmarks: bookmarkCount,
      });
      return NextResponse.json({
        code: ApiCode.OK,
        data: {
          ...item,
          likeCount: 0,
          bookmarkCount,
          downvoteCount: 0,
          liked: false,
          bookmarked: !!bookmarkRow?.id,
          downvoted: false,
          _count: {
            comments: commentCount,
            likes: 0,
            bookmarks: bookmarkCount,
            downvotes: 0,
          },
        },
      });
    }

    const token = getBearerToken(request);
    const tokenPayload = token ? await verifyUserToken(token) : null;
    const viewerId = tokenPayload?.userId;

    const [post, likedRow, bookmarkRow, downvoteRow] = await Promise.all([
      prisma.post.findFirst({
        where: {
          id: safePostId,
          status: PostStatus.PUBLISHED,
        },
        select: {
          id: true,
          title: true,
          content: true,
          createdAt: true,
          updatedAt: true,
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
          comments: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              content: true,
              createdAt: true,
              author: {
                select: {
                  id: true,
                  username: true,
                  email: true,
                },
              },
            },
          },
          _count: {
            select: { likes: true, bookmarks: true, downvotes: true, comments: true },
          },
        },
      }),
      viewerId?.length
        ? prisma.postLike.findUnique({
            where: { postId_userId: { postId: safePostId, userId: viewerId } },
            select: { id: true },
          })
        : Promise.resolve(null),
      viewerId?.length
        ? prisma.postBookmark.findUnique({
            where: { postId_userId: { postId: safePostId, userId: viewerId } },
            select: { id: true },
          })
        : Promise.resolve(null),
      viewerId?.length
        ? prisma.postDownvote.findUnique({
            where: { postId_userId: { postId: safePostId, userId: viewerId } },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    const { _count, ...rest } = post;

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        ...rest,
        likeCount: _count.likes,
        bookmarkCount: _count.bookmarks,
        downvoteCount: _count.downvotes,
        liked: !!likedRow?.id,
        bookmarked: !!bookmarkRow?.id,
        downvoted: !!downvoteRow?.id,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}

/**
 * 编辑帖子，仅帖子作者允许操作。
 */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const currentUser = await getCurrentUser(request);
    if (!currentUser?.id) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const safePostId = await getSafePostId(context);
    if (!safePostId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const payload = (await request.json()) as UpdatePostPayload;
    const validatedPayload = validateUpdatePostPayload(payload);
    if (!validatedPayload) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const post = await getPostPermissionInfo(safePostId);
    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    if (post.authorId !== currentUser.id) {
      return NextResponse.json(
        { code: ApiCode.FORBIDDEN, message: ERROR_MESSAGE.FORBIDDEN },
        { status: 403 },
      );
    }

    const updatedPost = await prisma.post.update({
      where: { id: post.id },
      data: {
        title: validatedPayload.title,
        content: validatedPayload.content,
      },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: updatedPost,
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}

/**
 * 删除帖子，帖子作者本人或管理员允许操作。
 */
export async function DELETE(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const currentUser = await getCurrentUser(request);
    if (!currentUser?.id) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const safePostId = await getSafePostId(context);
    if (!safePostId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const post = await getPostPermissionInfo(safePostId);
    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    const isAuthor = post.authorId === currentUser.id;
    const isAdmin = currentUser.role === UserRole.ADMIN;
    if (!isAuthor && !isAdmin) {
      return NextResponse.json(
        { code: ApiCode.FORBIDDEN, message: ERROR_MESSAGE.FORBIDDEN },
        { status: 403 },
      );
    }

    await prisma.post.delete({
      where: { id: post.id },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        deletedId: post.id,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
