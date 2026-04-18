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
 * 切换当前用户对帖子的踩（已踩则取消）。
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

    if (decodeCorpusVirtualPostId(postId)) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.CORPUS_NO_VOTE },
        { status: 400 },
      );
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

    const existing = await prisma.postDownvote.findUnique({
      where: { postId_userId: { postId, userId } },
      select: { id: true },
    });

    if (existing?.id) {
      await prisma.postDownvote.delete({ where: { id: existing.id } });
    } else {
      await prisma.postDownvote.create({
        data: { postId, userId },
      });
    }

    const downvoteCount = await prisma.postDownvote.count({ where: { postId } });

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        downvoted: !existing?.id,
        downvoteCount,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
