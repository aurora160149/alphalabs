import { NextResponse } from "next/server";
import { PostStatus, UserRole } from "@prisma/client";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { getBearerToken, verifyUserToken } from "@/lib/auth";
import { requirePrisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    postId: string;
    commentId: string;
  }>;
};

type UpdateCommentPayload = {
  content?: string;
};

/**
 * 校验评论更新参数并返回清洗后的数据。
 */
function validateUpdateCommentPayload(payload: UpdateCommentPayload): { content: string } | null {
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
 * 提取并校验路由参数。
 */
async function getSafeRouteParams(context: RouteContext): Promise<{
  postId: string;
  commentId: string;
} | null> {
  const { postId, commentId } = await context.params;
  const safePostId = postId?.trim();
  const safeCommentId = commentId?.trim();

  if (!safePostId?.length || !safeCommentId?.length) {
    return null;
  }

  return { postId: safePostId, commentId: safeCommentId };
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
 * 查询评论并附带所属帖子状态。
 */
async function getCommentWithPostStatus(postId: string, commentId: string) {
  const prisma = requirePrisma();
  return prisma.comment.findFirst({
    where: {
      id: commentId,
      postId,
      post: {
        status: PostStatus.PUBLISHED,
      },
    },
    select: {
      id: true,
      authorId: true,
    },
  });
}

/**
 * 编辑评论，仅评论作者本人允许操作。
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

    const safeParams = await getSafeRouteParams(context);
    if (!safeParams?.postId || !safeParams?.commentId) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const payload = (await request.json()) as UpdateCommentPayload;
    const validatedPayload = validateUpdateCommentPayload(payload);
    if (!validatedPayload?.content) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const comment = await getCommentWithPostStatus(safeParams.postId, safeParams.commentId);
    if (!comment?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.COMMENT_NOT_FOUND },
        { status: 404 },
      );
    }

    if (comment.authorId !== currentUser.id) {
      return NextResponse.json(
        { code: ApiCode.FORBIDDEN, message: ERROR_MESSAGE.FORBIDDEN },
        { status: 403 },
      );
    }

    const updatedComment = await prisma.comment.update({
      where: {
        id: comment.id,
      },
      data: {
        content: validatedPayload.content,
      },
      select: {
        id: true,
        content: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: updatedComment,
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}

/**
 * 删除评论，评论作者本人或管理员允许操作。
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

    const safeParams = await getSafeRouteParams(context);
    if (!safeParams?.postId || !safeParams?.commentId) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const comment = await getCommentWithPostStatus(safeParams.postId, safeParams.commentId);
    if (!comment?.id) {
      return NextResponse.json(
        { code: ApiCode.NOT_FOUND, message: ERROR_MESSAGE.COMMENT_NOT_FOUND },
        { status: 404 },
      );
    }

    const isAuthor = comment.authorId === currentUser.id;
    const isAdmin = currentUser.role === UserRole.ADMIN;
    if (!isAuthor && !isAdmin) {
      return NextResponse.json(
        { code: ApiCode.FORBIDDEN, message: ERROR_MESSAGE.FORBIDDEN },
        { status: 403 },
      );
    }

    await prisma.comment.delete({
      where: { id: comment.id },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        deletedId: comment.id,
      },
    });
  } catch {
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: ERROR_MESSAGE.SERVER_ERROR },
      { status: 500 },
    );
  }
}
