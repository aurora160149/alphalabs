import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import { forumPostExcerpt } from "@/lib/forum-types";
import { requirePrisma } from "@/lib/prisma";

/**
 * 解析分页参数，超出范围时回退默认值。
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
 * 解析登录用户信息。
 */
async function getCurrentUserId(request: Request): Promise<string | null> {
  const token = getBearerToken(request);
  const tokenPayload = token ? await verifyUserToken(token) : null;

  return tokenPayload?.userId?.length ? tokenPayload.userId : null;
}

/**
 * 查询当前登录用户的帖子列表。
 */
export async function GET(request: Request) {
  try {
    const prisma = requirePrisma();
    const userId = await getCurrentUserId(request);
    if (!userId?.length) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const { page, pageSize } = getPaginationParams(request);
    const skip = (page - 1) * pageSize;

    const [list, total] = await Promise.all([
      prisma.post.findMany({
        where: {
          authorId: userId,
          status: PostStatus.PUBLISHED,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        select: {
          id: true,
          title: true,
          content: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              comments: true,
            },
          },
        },
      }),
      prisma.post.count({
        where: {
          authorId: userId,
          status: PostStatus.PUBLISHED,
        },
      }),
    ]);

    const previewLen = VALIDATION_LIMIT.LIST_CONTENT_PREVIEW_CHARS;
    const listWithPreview = list.map((row) => ({
      ...row,
      content: forumPostExcerpt(row.content, previewLen),
    }));

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        list: listWithPreview,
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
