import { NextResponse } from "next/server";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { hashPassword } from "@/lib/password";
import { logPrismaRouteError, prismaFailureMessage } from "@/lib/prisma-route-error";
import { requirePrisma } from "@/lib/prisma";

type RegisterPayload = {
  email?: string;
  username?: string;
  password?: string;
};

/**
 * 判断邮箱格式是否基本有效。
 */
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * 校验注册请求参数并返回清洗后的数据。
 */
function validateRegisterPayload(payload: RegisterPayload): {
  email: string;
  username: string;
  password: string;
} | null {
  const email = payload?.email?.trim().toLowerCase();
  const username = payload?.username?.trim();
  const password = payload?.password;

  const isEmailOk = !!email?.length && isValidEmail(email);
  const isUsernameOk =
    !!username?.length &&
    username.length >= VALIDATION_LIMIT.USERNAME_MIN &&
    username.length <= VALIDATION_LIMIT.USERNAME_MAX;
  const isPasswordOk = !!password?.length && password.length >= VALIDATION_LIMIT.PASSWORD_MIN;

  if (!isEmailOk || !isUsernameOk || !isPasswordOk) {
    return null;
  }

  return { email, username, password };
}

/**
 * 处理用户注册请求。
 */
export async function POST(request: Request) {
  try {
    const prisma = requirePrisma();
    const payload = (await request.json()) as RegisterPayload;
    const validatedPayload = validateRegisterPayload(payload);

    if (!validatedPayload) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const { email, username, password } = validatedPayload;

    const existedUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
      select: { id: true },
    });

    if (existedUser?.id) {
      return NextResponse.json(
        { code: ApiCode.CONFLICT, message: ERROR_MESSAGE.USER_EXISTS },
        { status: 409 },
      );
    }

    const createdUser = await prisma.user.create({
      data: {
        email,
        username,
        passwordHash: hashPassword(password),
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: createdUser,
    });
  } catch (e) {
    logPrismaRouteError("auth/register", e);
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: prismaFailureMessage(e) },
      { status: 503 },
    );
  }
}
