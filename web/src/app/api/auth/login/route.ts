import { NextResponse } from "next/server";
import { ApiCode, ERROR_MESSAGE, VALIDATION_LIMIT } from "@/lib/api-constants";
import { signUserToken } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { logPrismaRouteError, prismaFailureMessage } from "@/lib/prisma-route-error";
import { requirePrisma } from "@/lib/prisma";

type LoginPayload = {
  account?: string;
  password?: string;
};

/**
 * 校验登录参数并返回清洗后的数据。
 */
function validateLoginPayload(payload: LoginPayload): { account: string; password: string } | null {
  const account = payload?.account?.trim();
  const password = payload?.password;
  const isAccountOk = !!account?.length;
  const isPasswordOk = !!password?.length && password.length >= VALIDATION_LIMIT.PASSWORD_MIN;

  if (!isAccountOk || !isPasswordOk) {
    return null;
  }

  return { account, password };
}

/**
 * 处理用户登录请求。
 */
export async function POST(request: Request) {
  try {
    const prisma = requirePrisma();
    const payload = (await request.json()) as LoginPayload;
    const validatedPayload = validateLoginPayload(payload);

    if (!validatedPayload) {
      return NextResponse.json(
        { code: ApiCode.BAD_REQUEST, message: ERROR_MESSAGE.INVALID_PAYLOAD },
        { status: 400 },
      );
    }

    const { account, password } = validatedPayload;
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: account.toLowerCase() }, { username: account }],
      },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        passwordHash: true,
      },
    });

    const isPasswordMatched = verifyPassword(password, user?.passwordHash ?? "");
    if (!user?.id || !isPasswordMatched) {
      return NextResponse.json(
        { code: ApiCode.UNAUTHORIZED, message: ERROR_MESSAGE.INVALID_CREDENTIALS },
        { status: 401 },
      );
    }

    const token = await signUserToken(user.id);
    return NextResponse.json({
      code: ApiCode.OK,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          username: user.username,
          role: user.role,
        },
      },
    });
  } catch (e) {
    logPrismaRouteError("auth/login", e);
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: prismaFailureMessage(e) },
      { status: 503 },
    );
  }
}
