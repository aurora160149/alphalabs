import process from "node:process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, UserRole } from "@prisma/client";

/**
 * 读取命令行参数中的账号（用户名或邮箱）。
 */
function getAccountArg() {
  const account = process.argv?.[2]?.trim();
  return account?.length ? account : null;
}

/**
 * 创建 Prisma 实例。
 */
function createPrismaClient() {
  const connectionString = process.env?.DATABASE_URL?.trim();
  if (!connectionString?.length) {
    throw new Error("DATABASE_URL 未配置");
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * 根据账号将用户更新为管理员角色。
 */
async function setAdminRole() {
  const account = getAccountArg();
  if (!account?.length) {
    throw new Error("请传入用户名或邮箱，例如: npm run admin:set -- alice");
  }

  const prisma = createPrismaClient();

  try {
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: account }, { email: account.toLowerCase() }],
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
    });

    if (!user?.id) {
      throw new Error("用户不存在");
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { role: UserRole.ADMIN },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
    });

    console.log("管理员设置成功:");
    console.log(updated);
  } finally {
    await prisma.$disconnect();
  }
}

setAdminRole().catch((error) => {
  console.error("管理员设置失败:", error?.message ?? error);
  process.exit(1);
});
