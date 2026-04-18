import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const __dirname = dirname(fileURLToPath(import.meta.url));

function createPrisma() {
  const connectionString = process.env?.DATABASE_URL?.trim();
  if (!connectionString?.length) {
    throw new Error("DATABASE_URL 未配置");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * 将 corpus_fetch.py 生成的 JSON 写入 CorpusArticle（可选；日常请用 corpus_seed.py 纯 Python 入库）。
 */
async function main() {
  const filePath = join(__dirname, "corpus-articles.generated.json");
  let raw;
  try {
    raw = JSON.parse(readFileSync(filePath, "utf-8"));
  } catch {
    throw new Error(
      "请先运行: python scripts/corpus_fetch.py，或直接用 python scripts/corpus_seed.py 抓取并入库",
    );
  }

  const articles = Array.isArray(raw?.articles) ? raw.articles : [];
  if (!articles.length) {
    throw new Error("corpus-articles.generated.json 中 articles 为空");
  }

  const prisma = createPrisma();
  let n = 0;
  try {
    for (let i = 0; i < articles.length; i++) {
      const row = articles[i];
      const corpusKey = row?.corpusKey?.trim();
      const slug = row?.slug?.trim();
      const title = row?.title?.trim();
      const bodyMd = row?.bodyMd?.trim();
      const sourceUrl = row?.sourceUrl?.trim();
      const sortOrder = Number.isInteger(row?.sortOrder) ? row.sortOrder : i;

      if (!corpusKey?.length || !slug?.length || !title?.length || !bodyMd?.length || !sourceUrl?.length) {
        continue;
      }

      await prisma.corpusArticle.upsert({
        where: { corpusKey_slug: { corpusKey, slug } },
        create: {
          corpusKey,
          slug,
          title: title.slice(0, 500),
          bodyMd,
          sourceUrl,
          sortOrder,
        },
        update: {
          title: title.slice(0, 500),
          bodyMd,
          sourceUrl,
          sortOrder,
        },
      });
      n += 1;
    }
    console.log(`已导入 / 更新 ${n} 条 CorpusArticle。`);

    const colPath = join(__dirname, "../src/lib/content/column-categories.json");
    const cols = JSON.parse(readFileSync(colPath, "utf-8"));
    for (const col of Array.isArray(cols) ? cols : []) {
      const slug = typeof col?.slug === "string" ? col.slug.trim() : "";
      const label = typeof col?.label === "string" ? col.label.trim() : slug;
      const sortOrder = Number.isInteger(col?.sortOrder) ? col.sortOrder : 0;
      if (!slug.length) continue;
      await prisma.forumCategory.upsert({
        where: { slug },
        create: { slug, name: label || slug, sortOrder },
        update: { name: label || slug, sortOrder },
      });
    }
    const categories = await prisma.forumCategory.findMany({ select: { id: true, slug: true } });
    const slugToId = new Map(categories.map((c) => [c.slug, c.id]));
    let syncN = 0;
    for (const col of Array.isArray(cols) ? cols : []) {
      const ck = typeof col?.corpusKey === "string" ? col.corpusKey.trim() : "";
      const slug = typeof col?.slug === "string" ? col.slug.trim() : "";
      if (!ck?.length || !slug?.length) continue;
      const fid = slugToId.get(slug);
      if (!fid) continue;
      const r = await prisma.corpusArticle.updateMany({ where: { corpusKey: ck }, data: { forumCategoryId: fid } });
      syncN += r.count;
    }
    console.log(`已按专栏配置同步 forumCategoryId（影响行数累计 ${syncN}）。`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
