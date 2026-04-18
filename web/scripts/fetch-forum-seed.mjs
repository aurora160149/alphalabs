import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Dev.to 标签映射到六个社区板块 slug（与专栏一致；Web 前端类归入 frontend）。 */
const TAG_TO_SLUG = {
  javascript: "frontend",
  react: "frontend",
  vue: "frontend",
  css: "frontend",
  webdev: "frontend",
  beginners: "frontend",
  typescript: "frontend",
  python: "engineering",
  go: "engineering",
  node: "engineering",
  backend: "engineering",
  ruby: "engineering",
  docker: "engineering",
  devops: "engineering",
  kubernetes: "engineering",
  discuss: "frontend",
  business: "frontend",
  finance: "frontend",
  startup: "strategy",
  productivity: "tools",
  tooling: "tools",
  opensource: "tools",
  ai: "ai",
  machinelearning: "ai",
  datascience: "quant",
  algorithms: "quant",
};

/** @type {readonly [string, string][]} tag, 默认板块 slug */
const QUERIES = [
  ["webdev", "frontend"],
  ["javascript", "frontend"],
  ["python", "engineering"],
  ["datascience", "quant"],
  ["startup", "strategy"],
  ["productivity", "tools"],
  ["machinelearning", "ai"],
];

/**
 * @param {string[] | undefined} tags
 * @param {string} fallback
 */
function mapCategorySlug(tags, fallback) {
  for (const raw of tags ?? []) {
    const key = typeof raw === "string" ? raw.toLowerCase() : "";
    if (key && TAG_TO_SLUG[key]) {
      return TAG_TO_SLUG[key];
    }
  }
  return fallback;
}

/**
 * @param {string} tag
 * @param {number} [perPage]
 */
async function fetchArticlesByTag(tag, perPage = 9) {
  const url = `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=${perPage}&state=all`;
  const response = await fetch(url, {
    headers: { "User-Agent": "AlphaLabs-ForumSeed/1.0 (+https://dev.to)" },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return /** @type {Promise<Record<string, unknown>[]>} */ (response.json());
}

async function main() {
  const seen = new Set();
  const items = [];

  for (const [tag, fallbackSlug] of QUERIES) {
    let rows;
    try {
      rows = await fetchArticlesByTag(tag);
    } catch (err) {
      console.warn(`[warn] 跳过标签 ${tag}:`, err?.message ?? err);
      continue;
    }

    for (const row of rows) {
      const link = String(row.url ?? "").trim();
      if (!link || seen.has(link)) {
        continue;
      }
      seen.add(link);

      const title = (String(row.title ?? "").trim() || "Untitled").slice(0, 200);
      const desc = String(row.description ?? "").trim().slice(0, 900);
      const tagList = Array.isArray(row.tag_list) ? row.tag_list.map(String) : [];

      items.push({
        title,
        excerpt: desc,
        sourceUrl: link,
        sourceName: "DEV Community",
        categorySlug: mapCategorySlug(tagList, fallbackSlug),
      });
    }
  }

  const outPath = join(__dirname, "forum-seed.generated.json");
  writeFileSync(outPath, JSON.stringify({ items }, null, 2), "utf-8");
  console.log(`已写入 ${items.length} 条摘要（Dev.to）-> ${outPath}`);
}

main().catch((err) => {
  console.error("抓取失败:", err?.message ?? err);
  process.exit(1);
});
