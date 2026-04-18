import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import { decodeCorpusVirtualPostId } from "@/lib/forum-corpus";
import { requirePrisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    postId: string;
  }>;
};

type CreateCommentPayload = {
  content?: string;
};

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
 * 校验评论参数并返回清洗后的数据。
 */
function validateCreateCommentPayload(payload: CreateCommentPayload): { content: string } | null {
  const content = payload?.content?.trim();
  const isContentOk =
    !!content?.length &&
    content.length >= VALIDATION_LIMIT.COMMENT_CONTENT_MIN &&
    content.length <= VALIDATION_LIMIT.COMMENT_CONTENT_MAX;

  if (!isContentOk) {
    return null;
  }

  return { content };
}

/**
 * 检查帖子是否存在且为已发布状态。
 */
async function getPublishedPost(postId: string): Promise<{ id: string } | null> {
  const prisma = requirePrisma();
  return prisma.post.findFirst({
    where: {
      id: postId,
      status: PostStatus.PUBLISHED,
    },
    select: {
      id: true,
    },
  });
}

/**
 * 创建评论（需要登录态）。
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const token = getBearerToken(request);
    const payloadFromToken = token ? await verifyUserToken(token) : null;

    if (!payloadFromToken?.userId) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const { postId } = await context.params;
    const safePostId = postId?.trim();
    if (!safePostId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const payload = (await request.json()) as CreateCommentPayload;
    const validatedPayload = validateCreateCommentPayload(payload);
    if (!validatedPayload) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const corpusParsed = decodeCorpusVirtualPostId(safePostId);
    if (corpusParsed) {
      const article = await prisma.corpusArticle.findUnique({
        where: {
          corpusKey_slug: { corpusKey: corpusParsed.corpusKey, slug: corpusParsed.slug },
        },
        select: { id: true },
      });
      if (!article?.id) {
        return NextResponse.json(
          { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
          { status: 404 },
        );
      }
      const comment = await prisma.corpusComment.create({
        data: {
          content: validatedPayload.content,
          corpusArticleId: article.id,
          authorId: payloadFromToken.userId,
        },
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
      });
      return NextResponse.json({
        code: ApiCode.OK,
        data: comment,
      });
    }

    const post = await getPublishedPost(safePostId);
    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    const comment = await prisma.comment.create({
      data: {
        content: validatedPayload.content,
        postId: safePostId,
        authorId: payloadFromToken.userId,
      },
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
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: comment,
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}

/**
 * 查询某个帖子下的评论列表（分页）。
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const { postId } = await context.params;
    const safePostId = postId?.trim();
    if (!safePostId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const corpusParsed = decodeCorpusVirtualPostId(safePostId);
    if (corpusParsed) {
      const article = await prisma.corpusArticle.findUnique({
        where: {
          corpusKey_slug: { corpusKey: corpusParsed.corpusKey, slug: corpusParsed.slug },
        },
        select: { id: true },
      });
      if (!article?.id) {
        return NextResponse.json(
          { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
          { status: 404 },
        );
      }
      const { page, pageSize } = getPaginationParams(request);
      const skip = (page - 1) * pageSize;
      const [list, total] = await Promise.all([
        prisma.corpusComment.findMany({
          where: { corpusArticleId: article.id },
          orderBy: { createdAt: "asc" },
          skip,
          take: pageSize,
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
        }),
        prisma.corpusComment.count({
          where: { corpusArticleId: article.id },
        }),
      ]);
      return NextResponse.json({
        code: ApiCode.OK,
        data: {
          list,
          page,
          pageSize,
          total,
        },
      });
    }

    const post = await getPublishedPost(safePostId);
    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    const { page, pageSize } = getPaginationParams(request);
    const skip = (page - 1) * pageSize;

    const [list, total] = await Promise.all([
      prisma.comment.findMany({
        where: { postId: safePostId },
        orderBy: { createdAt: "asc" },
        skip,
        take: pageSize,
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
      }),
      prisma.comment.count({
        where: { postId: safePostId },
      }),
    ]);

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        list,
        page,
        pageSize,
        total,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
