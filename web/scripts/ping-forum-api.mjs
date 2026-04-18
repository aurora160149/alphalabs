/**
 * 本地复现 /api/forum/categories 与 /api/posts 用到的 Prisma 调用（node --env-file=.env scripts/ping-forum-api.mjs）。
 */
import process from "node:process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PostStatus, PrismaClient } from "@prisma/client";

const connectionString = process.env?.DATABASE_URL?.trim();
if (!connectionString?.length) {
  console.error("DATABASE_URL 未配置");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  try {
    const rows = await prisma.forumCategory.findMany({
      orderBy: { sortOrder: "asc" },
      take: 2,
      select: { slug: true, _count: { select: { posts: { where: { status: PostStatus.PUBLISHED } } } } },
    });
    console.log("forumCategory", rows.length);

    await prisma.corpusArticle.groupBy({
      by: ["forumCategoryId"],
      where: { forumCategoryId: { not: null } },
      _count: { _all: true },
    });
    console.log("corpus groupBy fk ok");

    const ids = (await prisma.corpusArticle.findMany({ select: { id: true }, take: 3 })).map((r) => r.id);
    if (ids.length) {
      await prisma.corpusComment.groupBy({
        by: ["corpusArticleId"],
        where: { corpusArticleId: { in: ids } },
        _count: { _all: true },
      });
      console.log("corpusComment groupBy ok");
    } else {
      await prisma.corpusComment.groupBy({
        by: ["corpusArticleId"],
        where: { corpusArticleId: { in: [] } },
        _count: { _all: true },
      });
      console.log("corpusComment groupBy in:[] ok");
    }

    await prisma.post.findMany({
      where: { status: PostStatus.PUBLISHED },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 1,
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        isPinned: true,
        sourceUrl: true,
        author: { select: { id: true, username: true, email: true } },
        category: { select: { id: true, slug: true, name: true } },
        _count: { select: { comments: true, likes: true, bookmarks: true, downvotes: true } },
      },
    });
    console.log("post list select ok");
  } catch (e) {
    console.error("FAILED", e);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

await main();
