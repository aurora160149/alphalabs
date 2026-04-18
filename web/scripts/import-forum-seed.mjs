import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { PrismaPg } from "@prisma/adapter-pg";
import { PostStatus, PrismaClient } from "@prisma/client";

const __dirname = dirname(fileURLToPath(import.meta.url));

const BOT_EMAIL = "community-seed@local.invalid";
const BOT_USERNAME = "CommunitySeed";

/** 与 column-categories.json 一致；旧种子里的 market 已并入前端。 */
const ALLOWED_CATEGORY_SLUGS = new Set(["engineering", "quant", "ai", "frontend", "strategy", "tools"]);

/**
 * 将种子 JSON 中的 categorySlug 规范为当前六个板块之一。
 */
function resolveSeedCategorySlug(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (!s.length) {
    return "engineering";
  }
  if (s === "market") {
    return "frontend";
  }
  return ALLOWED_CATEGORY_SLUGS.has(s) ? s : "engineering";
}

/** 与 `src/lib/content/column-categories.json` 完全一致（专栏 = 板块）。 */
const SIX_CATEGORIES = JSON.parse(
  readFileSync(join(__dirname, "..", "src", "lib", "content", "column-categories.json"), "utf-8"),
).map((row) => ({
  slug: row.slug,
  name: row.label,
  sortOrder: row.sortOrder,
}));

/**
 * 与 @/lib/password 一致的 scrypt 哈希，用于机器人账号占位密码。
 */
function hashPassword(plainPassword) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(plainPassword, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function createPrismaClient() {
  const connectionString = process.env?.DATABASE_URL?.trim();
  if (!connectionString?.length) {
    throw new Error("DATABASE_URL 未配置");
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * 确保默认板块存在。
 */
async function ensureCategories(prisma) {
  for (const row of SIX_CATEGORIES) {
    await prisma.forumCategory.upsert({
      where: { slug: row.slug },
      create: { ...row },
      update: { name: row.name, sortOrder: row.sortOrder },
    });
  }
}

/**
 * 将旧版 backend / devops 并入「工程」并删行。注意：slug `frontend` 现为正式「前端」板块，不得再合并进工程。
 */
async function consolidateLegacyCategories(prisma) {
  const rows = await prisma.forumCategory.findMany({ select: { id: true, slug: true } });
  const idBySlug = new Map(rows.map((r) => [r.slug, r.id]));
  const engineeringId = idBySlug.get("engineering");
  if (!engineeringId) {
    return;
  }

  for (const legacySlug of ["backend", "devops"]) {
    const oldId = idBySlug.get(legacySlug);
    if (!oldId) {
      continue;
    }
    await prisma.post.updateMany({
      where: { categoryId: oldId },
      data: { categoryId: engineeringId },
    });
    await prisma.forumCategory.deleteMany({ where: { slug: legacySlug } });
  }
}

/**
 * 原「市场」板块停用：帖子迁入「前端」后删除 market 行。
 */
async function migrateMarketToFrontend(prisma) {
  const rows = await prisma.forumCategory.findMany({ select: { id: true, slug: true } });
  const idBySlug = new Map(rows.map((r) => [r.slug, r.id]));
  const marketId = idBySlug.get("market");
  const frontendId = idBySlug.get("frontend");
  if (!marketId || !frontendId) {
    return;
  }
  await prisma.post.updateMany({
    where: { categoryId: marketId },
    data: { categoryId: frontendId },
  });
  await prisma.forumCategory.deleteMany({ where: { slug: "market" } });
}

/**
 * 确保演示发帖机器人账号存在。
 */
async function ensureBotUser(prisma) {
  return prisma.user.upsert({
    where: { email: BOT_EMAIL },
    create: {
      email: BOT_EMAIL,
      username: BOT_USERNAME,
      passwordHash: hashPassword(randomBytes(32).toString("hex")),
    },
    update: {},
    select: { id: true },
  });
}

/**
 * 读取 Python 生成的 JSON。
 */
function loadSeedFile() {
  const path = join(__dirname, "forum-seed.generated.json");
  const raw = readFileSync(path, "utf-8");
  return JSON.parse(raw);
}

/**
 * 导入或更新外链摘要帖。
 */
async function importSeed() {
  const prisma = createPrismaClient();
  const data = loadSeedFile();
  const items = Array.isArray(data?.items) ? data.items : [];

  if (!items.length) {
    throw new Error("forum-seed.generated.json 中 items 为空，请先运行: python scripts/fetch_forum_seed.py");
  }

  try {
    await ensureCategories(prisma);
    await consolidateLegacyCategories(prisma);
    await migrateMarketToFrontend(prisma);
    const bot = await ensureBotUser(prisma);
    const slugToId = new Map(
      (await prisma.forumCategory.findMany({ select: { id: true, slug: true } })).map((c) => [c.slug, c.id]),
    );

    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const sourceUrl = item?.sourceUrl?.trim();
      if (!sourceUrl?.length) {
        continue;
      }

      const slug = resolveSeedCategorySlug(item?.categorySlug);
      const categoryId = slugToId.get(slug) ?? slugToId.get("engineering");
      if (!categoryId) {
        continue;
      }

      const title = String(item.title || "未命名").slice(0, 120);
      const excerpt = String(item.excerpt || "").slice(0, 1200);
      const sourceName = String(item.sourceName || "网络");
      const content = `${excerpt}\n\n---\n📎 以下为公开摘要与链接，转载自「${sourceName}」，仅作站内演示，版权归原作者。\n${sourceUrl}`;

      const isPinned = i < 2;

      await prisma.post.upsert({
        where: { sourceUrl },
        create: {
          title,
          content,
          status: PostStatus.PUBLISHED,
          isPinned,
          sourceUrl,
          authorId: bot.id,
          categoryId,
        },
        update: {
          title,
          content,
          isPinned,
          categoryId,
          status: PostStatus.PUBLISHED,
        },
      });
      n += 1;
    }

    console.log(`已导入 / 更新 ${n} 条演示帖子（按 sourceUrl 幂等）。`);
  } finally {
    await prisma.$disconnect();
  }
}

importSeed().catch((error) => {
  console.error("导入失败:", error?.message ?? error);
  process.exit(1);
});
