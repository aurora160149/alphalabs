import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * 创建带 pg 适配器的客户端（每次读取当前环境变量，避免模块加载顺序导致读到空串）。
 */
function createPrisma(): PrismaClient {
  const connectionString = process.env.DATABASE_URL ?? "";
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * 懒创建单例；未配置 DATABASE_URL 时返回 null，避免导入即抛错导致专栏等页面无法降级渲染。
 */
function getOrCreatePrisma(): PrismaClient | null {
  const connectionString = process.env.DATABASE_URL ?? "";
  if (!connectionString.length) {
    return null;
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrisma();
  }
  return globalForPrisma.prisma;
}

/**
 * 可能为 null（本地未配库、或仅静态页场景）；API 请用 `requirePrisma()`。
 */
export const prisma: PrismaClient | null = getOrCreatePrisma();

/**
 * API 与必须访问数据库的路由：无配置时抛出明确错误。
 */
export function requirePrisma(): PrismaClient {
  const client = getOrCreatePrisma();
  if (!client) {
    throw new Error("DATABASE_URL 未配置");
  }
  return client;
}
