import { SignJWT, jwtVerify } from "jose";
import { ERROR_MESSAGE } from "@/lib/api-constants";

const TOKEN_EXPIRES_IN = "7d";
const JWT_ALG = "HS256";
const AUTH_PREFIX = "Bearer ";

type JwtPayload = {
  userId: string;
};

/**
 * 获取 JWT 密钥并转换成可用于签名/验签的字节数组。
 */
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;

  if (!secret?.length) {
    throw new Error(ERROR_MESSAGE.TOKEN_SECRET_MISSING);
  }

  return new TextEncoder().encode(secret);
}

/**
 * 生成用户登录令牌。
 */
export async function signUserToken(userId: string): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: JWT_ALG })
    .setIssuedAt()
    .setExpirationTime(TOKEN_EXPIRES_IN)
    .sign(getJwtSecret());
}

/**
 * 校验令牌并返回解析后的载荷。
 */
export async function verifyUserToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: [JWT_ALG],
    });

    const userId = payload?.userId;
    if (typeof userId !== "string" || !userId?.length) {
      return null;
    }

    return { userId };
  } catch {
    return null;
  }
}

/**
 * 从 Authorization 请求头提取 Bearer Token。
 */
export function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith(AUTH_PREFIX)) {
    return null;
  }

  const token = authorization.slice(AUTH_PREFIX.length).trim();
  return token?.length ? token : null;
}
