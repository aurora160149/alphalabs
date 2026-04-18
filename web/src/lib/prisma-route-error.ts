import { Prisma } from "@prisma/client";
import { ERROR_MESSAGE } from "@/lib/api-constants";

/**
 * 将 Prisma / 连接异常转为接口可读文案（503 + INTERNAL_ERROR）。
 */
export function prismaFailureMessage(error: unknown): string {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2021" || error.code === "P2022") {
      return "数据库结构滞后于代码：请在 web 目录执行 npx prisma migrate deploy（或 migrate dev）后重启开发服务。";
    }
  }

  const msg = error instanceof Error ? error.message : String(error);

  if (msg.includes("DATABASE_URL") || msg.includes("未配置")) {
    return "数据库未配置：请在 web/.env 中设置 DATABASE_URL，启动 Postgres 后重启 dev。";
  }

  if (
    msg.includes("P1001") ||
    msg.includes("Can't reach database server") ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("connect ECONNREFUSED")
  ) {
    return "无法连接数据库：请确认 Postgres 已启动，且 DATABASE_URL 中的主机、端口、库名正确。";
  }

  if (
    msg.includes("does not exist") ||
    msg.includes("relation") ||
    (msg.includes("column") && msg.includes("failed"))
  ) {
    return "数据库结构滞后于代码：请执行 npx prisma migrate deploy 后重启。";
  }

  if (msg.includes("is not a function") || msg.includes("Cannot read propert")) {
    return "数据库客户端异常（常见于 dev 热更新后）：请重启 next dev；若仍失败请执行 npx prisma generate。";
  }

  return ERROR_MESSAGE.SERVER_ERROR;
}

/**
 * 开发环境下打印完整错误，便于对照终端日志。
 */
export function logPrismaRouteError(routeLabel: string, error: unknown): void {
  if (process.env.NODE_ENV === "development") {
    console.error(`[api:${routeLabel}]`, error);
  }
}
