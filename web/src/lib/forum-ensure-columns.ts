import type { PrismaClient } from "@prisma/client";
import { COLUMN_CATEGORIES, COLUMN_SLUGS } from "@/lib/content/column-categories";

/**
 * 按配置将 CorpusArticle.corpusKey 映射到 ForumCategory，写入 forumCategoryId（幂等）。
 */
export async function syncCorpusArticleForumCategoryIds(prisma: PrismaClient): Promise<void> {
  const categories = await prisma.forumCategory.findMany({
    where: { slug: { in: [...COLUMN_SLUGS] } },
    select: { id: true, slug: true },
  });
  const slugToId = new Map(categories.map((c) => [c.slug, c.id]));
  for (const col of COLUMN_CATEGORIES) {
    const ck = col.corpusKey?.trim();
    if (!ck?.length) {
      continue;
    }
    const catId = slugToId.get(col.slug);
    if (!catId?.length) {
      continue;
    }
    await prisma.corpusArticle.updateMany({
      where: { corpusKey: ck },
      data: { forumCategoryId: catId },
    });
  }
}

/**
 * 按 `column-categories.json` 在数据库中 upsert 六个论坛板块（slug/name/sortOrder），
 * 保证 /forum 与发帖选栏与专栏配置一致。
 */
export async function ensureForumColumnsInDb(prisma: PrismaClient): Promise<void> {
  for (const row of COLUMN_CATEGORIES) {
    await prisma.forumCategory.upsert({
      where: { slug: row.slug },
      create: {
        slug: row.slug,
        name: row.label,
        sortOrder: row.sortOrder,
      },
      update: {
        name: row.label,
        sortOrder: row.sortOrder,
      },
    });
  }
  await syncCorpusArticleForumCategoryIds(prisma);
}
