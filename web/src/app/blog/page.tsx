import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { COLUMN_CATEGORIES } from "@/lib/content/column-categories";
import { INSIGHTS_MAX_CARDS_PER_COLUMN, loadInsightColumnSections } from "@/lib/insights-data";

export const metadata = {
  title: "专栏",
  description: "量化、人工智能、工程与市场观察",
};

/** 专栏列表依赖文库数据，避免构建期快照导致线上库更新后仍显示旧列表 */
export const dynamic = "force-dynamic";

/**
 * 专栏列表页：六个主题；每栏至多 6 篇（文库全文优先，不足则静态演示文补齐）；点击进入左目录右正文。
 */
export default async function BlogIndexPage() {
  const grouped = await loadInsightColumnSections();
  const countBySlug = new Map(grouped.map((g) => [g.slug, g.totalArticleCount]));

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      <header className="mb-14 max-w-3xl sm:mb-20">
        <p className="text-sm font-medium uppercase tracking-[0.28em] text-amber-400/90 sm:text-base">
          Insights
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
          专栏
        </h1>
        <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">
          量化投资、人工智能实践与全栈工程方法论。以下为站内演示稿与外链收录全文，按六个主题归档；静态配图来自
          Unsplash。
        </p>
      </header>

      <nav
        aria-label="专栏导航"
        className="mb-16 flex flex-wrap gap-3 border-b border-slate-800/80 pb-6 sm:mb-20 sm:gap-3.5"
      >
        {COLUMN_CATEGORIES.map((col) => (
          <a
            key={col.slug}
            href={`#column-${col.slug}`}
            className="rounded-full border border-slate-600/90 bg-slate-900/60 px-4 py-2 text-sm text-slate-200 transition hover:border-amber-500/45 hover:text-amber-50"
          >
            {col.label}
            <span className="ml-1.5 tabular-nums text-slate-500">{countBySlug.get(col.slug) ?? 0}</span>
          </a>
        ))}
      </nav>

      <div className="flex flex-col gap-20 sm:gap-24">
        {grouped.map((col) => (
          <section key={col.slug} id={`column-${col.slug}`} className="scroll-mt-24">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/60 pb-5 sm:mb-10">
              <div className="min-w-0">
                <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">{col.label}</h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">{col.blurb}</p>
                <p className="mt-3 text-sm text-slate-500">
                  <Link
                    href={`/forum?category=${encodeURIComponent(col.slug)}`}
                    className="font-medium text-amber-400/90 underline-offset-4 hover:text-amber-300 hover:underline"
                  >
                    同主题社区
                  </Link>
                  <span className="tabular-nums">
                    ：{col.forumThreads.posts} 条讨论
                    {col.forumThreads.corpus > 0 ? ` · 全文库 ${col.forumThreads.corpus} 条（与论坛侧栏合计一致）` : ""}
                  </span>
                </p>
              </div>
              <p className="shrink-0 text-sm tabular-nums text-slate-500">
                本页展示 {Math.min(col.cards.length, INSIGHTS_MAX_CARDS_PER_COLUMN)} /{" "}
                {INSIGHTS_MAX_CARDS_PER_COLUMN} 篇
              </p>
            </div>

            {col.cards.length ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
                {col.cards.map((article) => (
                  <Link key={article.key} href={article.href} className="group block">
                    <Card className="h-full overflow-hidden border-slate-800/80 bg-slate-900/30 transition hover:border-amber-500/25 hover:shadow-amber-500/5">
                      <div className="relative aspect-[16/10] w-full overflow-hidden">
                        <Image
                          src={article.coverImage}
                          alt=""
                          fill
                          className="object-cover transition duration-500 group-hover:scale-105"
                          sizes="(max-width: 1024px) 100vw, 33vw"
                          priority={false}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                        <div className="absolute left-4 top-4">
                          <Badge>{article.badgeLabel}</Badge>
                        </div>
                      </div>
                      <CardHeader className="gap-2">
                        <CardTitle className="line-clamp-2 text-lg group-hover:text-amber-200">
                          {article.title}
                        </CardTitle>
                        <CardDescription className="line-clamp-2">{article.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="text-xs text-slate-500">{article.metaLine}</CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-800 py-14 text-center text-sm text-slate-500">
                该专栏文章筹备中，欢迎到
                <Link
                  href={`/forum?category=${encodeURIComponent(col.slug)}`}
                  className="mx-1 font-medium text-amber-400/90 underline-offset-4 hover:text-amber-300 hover:underline"
                >
                  社区同主题
                </Link>
                先讨论起来。
              </p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
