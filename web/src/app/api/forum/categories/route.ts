import { NextResponse } from "next/server";
import { PostStatus } from "@prisma/client";
import { ApiCode } from "@/lib/api-constants";
import { COLUMN_CATEGORIES, normalizeForumCategoriesToColumns } from "@/lib/content/column-categories";
import { ensureForumColumnsInDb } from "@/lib/forum-ensure-columns";
import { logPrismaRouteError, prismaFailureMessage } from "@/lib/prisma-route-error";
import { requirePrisma } from "@/lib/prisma";

/**
 * 列出社区板块：仅返回与「专栏」一致的六个 slug，顺序与专栏目录相同。
 * 首次访问时按 column-categories.json 自动写入六个板块，无需单独跑 import。
 */
export async function GET() {
  try {
    const prisma = requirePrisma();
    await ensureForumColumnsInDb(prisma);
    const rows = await prisma.forumCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        name: true,
        sortOrder: true,
        _count: {
          select: {
            posts: { where: { status: PostStatus.PUBLISHED } },
          },
        },
      },
    });

    const normalized = normalizeForumCategoriesToColumns(rows);

    const [corpusByFk, corpusLegacyByKey] = await Promise.all([
      prisma.corpusArticle.groupBy({
        by: ["forumCategoryId"],
        where: { forumCategoryId: { not: null } },
        _count: { _all: true },
      }),
      prisma.corpusArticle.groupBy({
        by: ["corpusKey"],
        where: { forumCategoryId: null },
        _count: { _all: true },
      }),
    ]);
    const corpusCountByCategoryId = new Map(
      corpusByFk
        .filter((g): g is typeof g & { forumCategoryId: string } => g.forumCategoryId != null)
        .map((g) => [g.forumCategoryId, g._count._all]),
    );
    const corpusLegacy = new Map(corpusLegacyByKey.map((g) => [g.corpusKey, g._count._all]));

    const list = normalized.map((row) => {
      const ck = COLUMN_CATEGORIES.find((c) => c.slug === row.slug)?.corpusKey?.trim();
      const fromFk = corpusCountByCategoryId.get(row.id) ?? 0;
      const fromLegacy = ck ? (corpusLegacy.get(ck) ?? 0) : 0;
      return {
        ...row,
        _count: {
          posts: row._count?.posts ?? 0,
          corpus: fromFk + fromLegacy,
        },
      };
    });

    return NextResponse.json({
      code: ApiCode.OK,
      data: { list },
    });
  } catch (e) {
    logPrismaRouteError("forum/categories", e);
    return NextResponse.json(
      { code: ApiCode.INTERNAL_ERROR, message: prismaFailureMessage(e) },
      { status: 503 },
    );
  }
}
