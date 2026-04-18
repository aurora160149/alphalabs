import raw from "@/lib/content/column-categories.json";

/** 与 `column-categories.json` 顺序、slug 一致（文章 `columnSlug` 类型）。 */
export const COLUMN_SLUGS = [
  "engineering",
  "quant",
  "ai",
  "frontend",
  "strategy",
  "tools",
] as const;

export type ColumnSlug = (typeof COLUMN_SLUGS)[number];

/**
 * 站内「专栏」与社区「板块」共用的六个主题（唯一数据源：`column-categories.json`，slug 与 ForumCategory 一致）。
 */
export const COLUMN_CATEGORIES = raw as readonly {
  slug: ColumnSlug;
  label: string;
  blurb: string;
  sortOrder: number;
  /** 与 `CorpusArticle.corpusKey` 对应时，列表优先展示文库全文（最多 6 篇），不足则用静态专栏文补足 */
  corpusKey?: string;
}[];

/** 六个板块 slug 集合（用于过滤接口多余数据）。 */
export const COLUMN_SLUGS_SET = new Set<string>(COLUMN_SLUGS);

/**
 * 根据 slug 取专栏展示名。
 */
export function columnLabelFor(slug: ColumnSlug): string {
  const hit = COLUMN_CATEGORIES.find((c) => c.slug === slug);
  return hit?.label ?? slug;
}

/**
 * 将接口返回的板块列表整理为与专栏相同的顺序，且仅保留这六个 slug。
 */
export function normalizeForumCategoriesToColumns<T extends { slug: string }>(list: T[]): T[] {
  const bySlug = new Map(list.map((row) => [row.slug, row]));
  return COLUMN_CATEGORIES.map((col) => bySlug.get(col.slug)).filter((row): row is T => row != null);
}
