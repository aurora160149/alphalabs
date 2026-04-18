import { NextResponse } from "next/server";
import { ApiCode, ERROR_MESSAGE } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import { requirePrisma } from "@/lib/prisma";

/**
 * 统计当前用户作为帖子作者收到的新评论数（排除本人评论），用于顶栏红点。
 */
export async function GET(request: Request) {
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

    const url = new URL(request.url);
    const sinceRaw = url.searchParams.get("since")?.trim();
    const since = sinceRaw?.length ? new Date(sinceRaw) : new Date(0);

    if (Number.isNaN(since.getTime())) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const count = await prisma.comment.count({
      where: {
        post: { authorId: userId },
        authorId: { not: userId },
        createdAt: { gt: since },
      },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: { count },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
