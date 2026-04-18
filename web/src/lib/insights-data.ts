import { PostStatus } from "@prisma/client";
import { ARTICLES } from "@/lib/content/articles";
import { COLUMN_CATEGORIES, type ColumnSlug } from "@/lib/content/column-categories";
import { prisma } from "@/lib/prisma";

type CorpusRow = {
  corpusKey: string;
  slug: string;
  title: string;
  bodyMd: string;
  createdAt: Date;
};

/**
 * 读取文库条目；数据库不可用或查询失败时返回空数组，专栏页降级为仅静态文。
 */
async function loadAllCorpusRows(): Promise<CorpusRow[]> {
  if (!prisma?.corpusArticle) {
    return [];
  }
  try {
    return await prisma.corpusArticle.findMany({
      orderBy: [{ corpusKey: "asc" }, { sortOrder: "asc" }],
      select: { corpusKey: true, slug: true, title: true, bodyMd: true, createdAt: true },
    });
  } catch (e) {
    console.error("[insights-data] corpusArticle.findMany failed:", e);
    return [];
  }
}

/** 每个专栏区块最多展示的卡片数 */
export const INSIGHTS_MAX_CARDS_PER_COLUMN = 6;

const CORPUS_DEFAULT_COVER =
  "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1600&q=80";

const CORPUS_COVER_BY_KEY: Record<string, string> = {
  "shanyue-deploy":
    "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80",
  "vue3js-interview":
    "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=1600&q=80",
};

export type InsightListCard = {
  key: string;
  href: string;
  title: string;
  description: string;
  coverImage: string;
  badgeLabel: string;
  metaLine: string;
};

/**
 * 按本地日历格式化为 YYYY-MM-DD（用于卡片日期，避免 toISOString 的 UTC 偏差）。
 */
function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * 从 Markdown 正文截取列表摘要（无格式纯文本）。
 */
export function excerptFromBodyMd(bodyMd: string, maxLen = 140): string {
  const t = bodyMd
    .replace(/^#{1,6}\s.+/gm, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]+`/g, " ")
    .replace(/\[(.*?)\]\([^)]+\)/g, "$1")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!t.length) {
    return "";
  }
  return t.length > maxLen ? `${t.slice(0, maxLen)}…` : t;
}

/** 与 /forum 侧栏统计对齐：用户帖 + 文库条数 */
export type ColumnForumThreads = { posts: number; corpus: number };

export type InsightColumnSection = {
  slug: ColumnSlug;
  label: string;
  blurb: string;
  cards: InsightListCard[];
  /** 该专栏下文库条数 + 静态条数（导航计数用，可能大于 6） */
  totalArticleCount: number;
  /** 社区同主题：已发布帖子数 + corpusKey 下文库条数（无库时为 0） */
  forumThreads: ColumnForumThreads;
};

/**
 * 按专栏 slug 拉取社区讨论量，供专栏页与论坛数字对齐。
 */
async function loadForumThreadCountByColumnSlug(): Promise<Partial<Record<ColumnSlug, ColumnForumThreads>>> {
  const db = prisma;
  if (!db) {
    return {};
  }
  try {
    const out: Partial<Record<ColumnSlug, ColumnForumThreads>> = {};
    await Promise.all(
      COLUMN_CATEGORIES.map(async (col) => {
        const ck = col.corpusKey?.trim();
        const [posts, corpus] = await Promise.all([
          db.post.count({
            where: { status: PostStatus.PUBLISHED, category: { slug: col.slug } },
          }),
          ck?.length ? db.corpusArticle.count({ where: { corpusKey: ck } }) : Promise.resolve(0),
        ]);
        out[col.slug] = { posts, corpus };
      }),
    );
    return out;
  } catch (e) {
    console.error("[insights-data] loadForumThreadCountByColumnSlug failed:", e);
    return {};
  }
}

/**
 * 拉取专栏首页所需分组卡片：文库优先，至多 6 条，不足则用同主题静态文补齐。
 */
export async function loadInsightColumnSections(): Promise<InsightColumnSection[]> {
  const allCorpus = await loadAllCorpusRows();

  const byCorpusKey = new Map<string, CorpusRow[]>();
  for (const row of allCorpus) {
    const arr = byCorpusKey.get(row.corpusKey) ?? [];
    arr.push(row);
    byCorpusKey.set(row.corpusKey, arr);
  }

  const base = COLUMN_CATEGORIES.map((col) => {
    const badgeLabel = col.label;
    const corpusKey = col.corpusKey?.trim();
    const corpusRows = corpusKey ? byCorpusKey.get(corpusKey) ?? [] : [];
    const corpusTake = corpusRows.slice(0, INSIGHTS_MAX_CARDS_PER_COLUMN);

    const cards: InsightListCard[] = corpusTake.map((row) => ({
      key: `corpus:${row.corpusKey}:${row.slug}`,
      href: `/reader/${row.corpusKey}?s=${encodeURIComponent(row.slug)}`,
      title: row.title,
      description: excerptFromBodyMd(row.bodyMd) || " ",
      coverImage: CORPUS_COVER_BY_KEY[row.corpusKey] ?? CORPUS_DEFAULT_COVER,
      badgeLabel,
      metaLine: `${formatLocalYmd(row.createdAt)} · 全文库`,
    }));

    const need = INSIGHTS_MAX_CARDS_PER_COLUMN - cards.length;
    if (need > 0) {
      const staticArts = ARTICLES.filter((a) => a.columnSlug === col.slug).slice(0, need);
      for (const a of staticArts) {
        cards.push({
          key: `static:${a.slug}`,
          href: `/blog/column/${col.slug}?s=${encodeURIComponent(a.slug)}`,
          title: a.title,
          description: a.description,
          coverImage: a.coverImage,
          badgeLabel,
          metaLine: `${a.publishedAt} · ${a.readTime}`,
        });
      }
    }

    const staticTotal = ARTICLES.filter((a) => a.columnSlug === col.slug).length;
    const totalArticleCount = corpusRows.length + staticTotal;

    return { slug: col.slug, label: col.label, blurb: col.blurb, cards, totalArticleCount };
  });

  const forumMap = await loadForumThreadCountByColumnSlug();
  return base.map((row) => ({
    ...row,
    forumThreads: forumMap[row.slug] ?? { posts: 0, corpus: 0 },
  }));
}
