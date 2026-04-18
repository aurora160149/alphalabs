import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/blog/article-body";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ARTICLES } from "@/lib/content/articles";
import { COLUMN_SLUGS, COLUMN_SLUGS_SET, columnLabelFor, type ColumnSlug } from "@/lib/content/column-categories";
import { cn } from "@/lib/utils";

type PageProps = {
  params: Promise<{ columnSlug: string }>;
  searchParams: Promise<{ s?: string }>;
};

/**
 * 静态预生成六个专栏的阅读器路由。
 */
export function generateStaticParams() {
  return COLUMN_SLUGS.map((columnSlug) => ({ columnSlug }));
}

/**
 * 同主题文章：左侧标题目录，右侧正文（站内静态专栏文）。
 */
export default async function BlogColumnReaderPage({ params, searchParams }: PageProps) {
  const { columnSlug: rawSlug } = await params;
  if (!COLUMN_SLUGS_SET.has(rawSlug)) {
    notFound();
  }
  const columnSlug = rawSlug as ColumnSlug;

  const list = ARTICLES.filter((a) => a.columnSlug === columnSlug).sort((a, b) =>
    a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0,
  );

  if (!list.length) {
    notFound();
  }

  const sp = await searchParams;
  const q = typeof sp?.s === "string" && sp.s.trim().length ? sp.s.trim() : "";
  const exists = list.some((x) => x.slug === q);
  const activeSlug = exists ? q : list[0].slug;
  const article = list.find((x) => x.slug === activeSlug)!;

  return (
    <div className="flex min-h-[calc(100dvh-57px)] min-w-0 flex-col lg:flex-row">
      <aside className="w-full shrink-0 border-b border-slate-800/90 bg-slate-950/80 lg:w-[min(28rem,32vw)] lg:border-b-0 lg:border-r lg:pt-4">
        <div className="sticky top-14 max-h-[40vh] overflow-y-auto px-3 py-3 lg:max-h-[calc(100dvh-57px)] lg:py-4">
          <p className="px-2 text-xs font-medium uppercase tracking-[0.2em] text-amber-500/90">Insights</p>
          <p className="mt-1 px-2 text-sm font-semibold text-slate-100">
            {columnLabelFor(columnSlug)} · 专栏
          </p>
          <nav className="mt-3 flex flex-col gap-0.5" aria-label="专栏目录">
            {list.map((row) => {
              const active = row.slug === activeSlug;
              return (
                <Link
                  key={row.slug}
                  href={`/blog/column/${columnSlug}?s=${encodeURIComponent(row.slug)}`}
                  className={cn(
                    "rounded-lg px-2 py-2 text-left text-sm transition",
                    active
                      ? "bg-amber-500/15 font-medium text-amber-100"
                      : "text-slate-400 hover:bg-slate-900/80 hover:text-slate-200",
                  )}
                >
                  <span className="line-clamp-3">{row.title}</span>
                </Link>
              );
            })}
          </nav>
          <Link
            href="/blog"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mt-4 w-full justify-start text-slate-500")}
          >
            ← 返回专栏首页
          </Link>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Badge>{columnLabelFor(article.columnSlug)}</Badge>
          <span>{article.publishedAt}</span>
          <span>·</span>
          <span>{article.readTime} 阅读</span>
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
          {article.title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-slate-400">{article.description}</p>

        <div className="relative mt-10 aspect-[21/9] w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800/80">
          <Image
            src={article.coverImage}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, 896px"
            priority
          />
        </div>

        <Card className="mt-10 max-w-3xl border-slate-800/80 bg-slate-900/40">
          <CardContent className="pt-8 text-base">
            <ArticleBody body={article.body} />
          </CardContent>
        </Card>

        {article.furtherReading?.length ? (
          <div className="mt-10 max-w-3xl rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
            <p className="text-sm font-medium text-amber-200">延伸阅读</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-300">
              {article.furtherReading.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-300 underline-offset-4 hover:underline"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </main>
    </div>
  );
}

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { columnSlug: rawSlug } = await params;
  if (!COLUMN_SLUGS_SET.has(rawSlug)) {
    return { title: "专栏" };
  }
  const columnSlug = rawSlug as ColumnSlug;
  const sp = await searchParams;
  const q = typeof sp?.s === "string" && sp.s.trim().length ? sp.s.trim() : "";
  const list = ARTICLES.filter((a) => a.columnSlug === columnSlug);
  const article = list.find((a) => a.slug === q) ?? list[0];
  return { title: article ? `${article.title} · ${columnLabelFor(columnSlug)}` : columnLabelFor(columnSlug) };
}
