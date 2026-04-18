import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import { decodeCorpusVirtualPostId } from "@/lib/forum-corpus";
import { requirePrisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

/**
 * 解析帖子 id。
 */
async function getSafePostId(context: RouteContext): Promise<string | null> {
  const { postId } = await context.params;
  const safe = postId?.trim();
  return safe?.length ? safe : null;
}

/**
 * 切换当前用户对帖子的收藏。
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const prisma = requirePrisma();
    const token = getBearerToken(request);
    const payload = token ? await verifyUserToken(token) : null;
    const userId = payload?.userId;

    if (!userId?.length) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const postId = await getSafePostId(context);
    if (!postId?.length) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const corpusParsed = decodeCorpusVirtualPostId(postId);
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
      const existing = await prisma.corpusBookmark.findUnique({
        where: { corpusArticleId_userId: { corpusArticleId: article.id, userId } },
        select: { id: true },
      });
      if (existing?.id) {
        await prisma.corpusBookmark.delete({ where: { id: existing.id } });
      } else {
        await prisma.corpusBookmark.create({
          data: { corpusArticleId: article.id, userId },
        });
      }
      const bookmarkCount = await prisma.corpusBookmark.count({
        where: { corpusArticleId: article.id },
      });
      return NextResponse.json({
        code: ApiCode.OK,
        data: {
          bookmarked: !existing?.id,
          bookmarkCount,
        },
      });
    }

    const post = await prisma.post.findFirst({
      where: { id: postId, status: PostStatus.PUBLISHED },
      select: { id: true },
    });

    if (!post?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.POST_NOT_FOUND },
        { status: 404 },
      );
    }

    const existing = await prisma.postBookmark.findUnique({
      where: { postId_userId: { postId, userId } },
      select: { id: true },
    });

    if (existing?.id) {
      await prisma.postBookmark.delete({ where: { id: existing.id } });
    } else {
      await prisma.postBookmark.create({
        data: { postId, userId },
      });
    }

    const bookmarkCount = await prisma.postBookmark.count({ where: { postId } });

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        bookmarked: !existing?.id,
        bookmarkCount,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
