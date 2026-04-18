"use client";

import { Hash, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { COLUMN_CATEGORIES, type ColumnSlug } from "@/lib/content/column-categories";
import { forumHubPath } from "@/lib/forum-list-context";
import { forumDiscussCanonicalPath, forumLibraryCanonicalPath } from "@/lib/forum-routes";
import type { ForumCategoryRow, ForumFeedSource } from "@/lib/forum-types";
import { categoryThreadTotal } from "@/lib/forum-types";
import { cn } from "@/lib/utils";

/** 带搜索词的主题语义路径（/forum/discuss|library/...?q=） */
function themePathWithOptionalQ(path: string, q: string): string {
  if (!q.length) {
    return path;
  }
  return `${path}?${new URLSearchParams({ q }).toString()}`;
}

type ForumSidebarProps = {
  categories: ForumCategoryRow[];
  activeCategorySlug: string;
  feedSource: ForumFeedSource;
  /** 与列表一致的搜索词，写入侧栏内链以保留筛选 */
  searchQuery: string;
  postTotal: number;
  loading?: boolean;
};

/**
 * 左侧导航：区分「社区讨论」与「专栏全文库」入口，徽标旁展示帖/文库拆分数。
 */
export function ForumSidebar({
  categories,
  activeCategorySlug,
  feedSource,
  searchQuery,
  postTotal,
  loading,
}: ForumSidebarProps) {
  const q = searchQuery.trim();
  const allActive = activeCategorySlug === "all";

  return (
    <Card className="border-slate-700/50 bg-slate-900/40 lg:sticky lg:top-20 lg:self-start">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <LayoutGrid className="size-4 text-amber-400/90" />
          专栏 · 讨论
        </CardTitle>
        <CardDescription>
          点主题进入<strong className="font-medium text-slate-400">社区讨论</strong>；点
          <strong className="font-medium text-amber-400/90">专栏长文</strong>
          查看该主题全文库。右侧数字为帖与文库合计。
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Link
          href={forumHubPath("all", q, "all")}
          scroll={false}
          className={cn(
            buttonVariants({ variant: allActive ? "default" : "ghost" }),
            "h-auto w-full justify-start gap-2 py-2.5 text-left font-normal",
          )}
        >
          <Hash className="size-4 shrink-0 opacity-70" />
          <span className="flex-1">全部</span>
          {loading ? (
            <span className="text-xs text-slate-500">…</span>
          ) : (
            <Badge variant="muted" className="tabular-nums">
              {postTotal}
            </Badge>
          )}
        </Link>
        {categories.map((cat) => {
          const blurb = COLUMN_CATEGORIES.find((c) => c.slug === cat.slug)?.blurb;
          const postsN = cat._count?.posts ?? 0;
          const corpusN = cat._count?.corpus ?? 0;
          const discussActive = activeCategorySlug === cat.slug && feedSource !== "corpus";
          const corpusActive = activeCategorySlug === cat.slug && feedSource === "corpus";

          return (
            <div
              key={cat.id}
              className="flex flex-col gap-1 rounded-lg border border-transparent px-0.5 py-0.5 transition hover:border-slate-800/60 hover:bg-slate-950/25"
            >
              <Link
                href={forumHubPath(cat.slug, q, "forum")}
                scroll={false}
                className={cn(
                  buttonVariants({ variant: discussActive ? "default" : "ghost" }),
                  "h-auto w-full justify-start gap-2 py-2.5 text-left font-normal",
                )}
                title="该主题下的社区发帖与回复"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{cat.name}</span>
                  {blurb ? (
                    <span className="mt-0.5 block line-clamp-2 text-[10px] font-normal leading-snug text-slate-500">
                      {blurb}
                    </span>
                  ) : null}
                </span>
                <Badge variant="muted" className="shrink-0 tabular-nums">
                  {categoryThreadTotal(cat)}
                </Badge>
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pl-2 pr-0.5 pb-0.5">
                <span className="text-[10px] tabular-nums text-slate-500">
                  帖 {postsN}
                  <span className="mx-1 text-slate-600">·</span>文库 {corpusN}
                </span>
                <Link
                  href={themePathWithOptionalQ(forumLibraryCanonicalPath(cat.slug as ColumnSlug), q)}
                  scroll={false}
                  title="该主题导入的全文库长文（虚拟帖）"
                  className={cn(
                    "text-[11px] font-medium underline-offset-2 transition hover:underline",
                    corpusActive ? "text-amber-200" : "text-amber-400/85 hover:text-amber-300",
                  )}
                >
                  专栏长文 →
                </Link>
              </div>
            </div>
          );
        })}
        {!categories.length && (
          <p className="px-1 py-2 text-xs text-slate-500">暂无专栏数据，请刷新页面重试。</p>
        )}
      </CardContent>
    </Card>
  );
}
