import Link from "next/link";
import { notFound } from "next/navigation";
import { ForumMarkdownBody } from "@/components/forum/forum-markdown-body";
import { buttonVariants } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

const CORPUS_LABEL: Record<string, { title: string; hint: string }> = {
  "vue3js-interview": {
    title: "Web 前端面试 · 全文库",
    hint: "正文转载自 vue3js.cn 面试官系列，仅供个人学习；版权归属原作者。",
  },
  "shanyue-deploy": {
    title: "前端部署 · 全文",
    hint: "正文转载自 q.shanyue.tech 山月专栏，仅供个人学习；版权归属原作者。",
  },
};

const CORPUS_META_FALLBACK_HINT =
  "以下为收录全文，版权归原作者；仅供个人学习使用，转载请注明出处。";

type PageProps = {
  params: Promise<{ corpusKey: string }>;
  searchParams: Promise<{ s?: string }>;
};

/**
 * 左栏标题目录、右栏 Markdown 正文（CorpusArticle）。
 */
export default async function CorpusReaderPage({ params, searchParams }: PageProps) {
  const { corpusKey } = await params;
  const sp = await searchParams;

  if (!prisma) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-slate-400">
        <p className="text-lg text-slate-200">无法加载文库</p>
        <p className="mt-3 text-sm">未配置数据库连接（DATABASE_URL）。请配置后重试。</p>
        <Link href="/blog" className={cn(buttonVariants({ variant: "secondary" }), "mt-8 inline-flex")}>
          返回专栏
        </Link>
      </div>
    );
  }

  const meta = CORPUS_LABEL[corpusKey] ?? {
    title: `${corpusKey.replace(/-/g, " ")} · 文库`,
    hint: CORPUS_META_FALLBACK_HINT,
  };

  let list: { slug: string; title: string }[];
  try {
    list = await prisma.corpusArticle.findMany({
      where: { corpusKey },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, title: true },
    });
  } catch (e) {
    console.error("[reader] corpusArticle.findMany failed:", e);
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-slate-400">
        <p className="text-lg text-slate-200">文库暂时无法读取</p>
        <p className="mt-3 text-sm">数据库连接失败，请检查 DATABASE_URL 与数据库是否已启动。</p>
        <Link href="/blog" className={cn(buttonVariants({ variant: "secondary" }), "mt-8 inline-flex")}>
          返回专栏
        </Link>
      </div>
    );
  }

  if (!list.length) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-slate-400">
        <p className="text-lg text-slate-200">该文库暂无数据</p>
        <p className="mt-3 text-sm">
          在项目根目录执行：
          <code className="mx-1 rounded bg-slate-800 px-2 py-0.5 text-amber-200/90">npm run corpus:import</code>
        </p>
        <Link href="/blog" className={cn(buttonVariants({ variant: "secondary" }), "mt-8 inline-flex")}>
          返回专栏
        </Link>
      </div>
    );
  }

  const q = typeof sp?.s === "string" && sp.s.trim().length ? sp.s.trim() : "";
  const exists = list.some((x) => x.slug === q);
  const activeSlug = exists ? q : list[0].slug;

  let article;
  try {
    article = await prisma.corpusArticle.findUnique({
      where: {
        corpusKey_slug: { corpusKey, slug: activeSlug },
      },
    });
  } catch (e) {
    console.error("[reader] corpusArticle.findUnique failed:", e);
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-slate-400">
        <p className="text-lg text-slate-200">正文加载失败</p>
        <p className="mt-3 text-sm">数据库连接异常，请稍后重试。</p>
        <Link href="/blog" className={cn(buttonVariants({ variant: "secondary" }), "mt-8 inline-flex")}>
          返回专栏
        </Link>
      </div>
    );
  }

  if (!article) {
    notFound();
  }

  return (
    <div className="flex min-h-[calc(100dvh-57px)] min-w-0 flex-col lg:flex-row">
      <aside className="w-full shrink-0 border-b border-slate-800/90 bg-slate-950/80 lg:w-[min(28rem,32vw)] lg:border-b-0 lg:border-r lg:pt-4">
        <div className="sticky top-14 max-h-[40vh] overflow-y-auto px-3 py-3 lg:max-h-[calc(100dvh-57px)] lg:py-4">
          <p className="px-2 text-xs font-medium uppercase tracking-[0.2em] text-amber-500/90">目录</p>
          <p className="mt-1 px-2 text-sm font-semibold text-slate-100">{meta.title}</p>
          <nav className="mt-3 flex flex-col gap-0.5" aria-label="文库目录">
            {list.map((row) => {
              const active = row.slug === activeSlug;
              return (
                <Link
                  key={row.slug}
                  href={`/reader/${corpusKey}?s=${encodeURIComponent(row.slug)}`}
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
        <p className="mb-4 text-xs text-slate-500">{meta.hint}</p>
        <p className="text-xs text-slate-600">
          原文：
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sky-400 hover:text-sky-300"
          >
            {article.sourceUrl}
          </a>
        </p>
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{article.title}</h1>
        <div className="mt-8 border-t border-slate-800/80 pt-8">
          <ForumMarkdownBody source={article.bodyMd} className="max-w-3xl text-base" />
        </div>
      </main>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps) {
  const { corpusKey } = await params;
  const m = CORPUS_LABEL[corpusKey] ?? { title: `${corpusKey} · 文库`, hint: "" };
  return { title: m.title };
}
