import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, LayoutGrid, MessagesSquare } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { COLUMN_CATEGORIES } from "@/lib/content/column-categories";
import { cn } from "@/lib/utils";
import { forumDiscussCanonicalPath, forumLibraryCanonicalPath } from "@/lib/forum-routes";

export const metadata: Metadata = {
  title: "六主题导航",
  description: "专栏长文、社区讨论与全文库 — 按同一套主题贯通",
};

/**
 * 主题枢纽：区分静态专栏阅读、社区讨论与文库列表三种入口。
 */
export default function ColumnsHubPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
      <header className="mb-12 max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-[0.28em] text-amber-400/90">Topics</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">六主题导航</h1>
        <p className="mt-4 text-slate-400">
          与站内专栏、社区板块、全文库共用同一套 slug。下面为每个主题提供三条清晰路径，减少「帖子和专栏分不清」的心智负担。
        </p>
      </header>

      <ul className="grid gap-5 sm:gap-6">
        {COLUMN_CATEGORIES.map((col) => (
          <li key={col.slug}>
            <Card className="border-slate-800/90 bg-slate-900/35">
              <CardHeader className="pb-2">
                <CardTitle className="text-xl text-slate-50">{col.label}</CardTitle>
                <CardDescription className="text-slate-500">{col.blurb}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href={`/blog/column/${col.slug}`}
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "inline-flex gap-2")}
                >
                  <BookOpen className="size-4 shrink-0" aria-hidden />
                  专栏阅读（静态长文目录）
                </Link>
                <Link
                  href={forumDiscussCanonicalPath(col.slug)}
                  className={cn(buttonVariants({ variant: "default", size: "sm" }), "inline-flex gap-2")}
                >
                  <MessagesSquare className="size-4 shrink-0" aria-hidden />
                  社区讨论
                </Link>
                <Link
                  href={forumLibraryCanonicalPath(col.slug)}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex gap-2")}
                >
                  <LayoutGrid className="size-4 shrink-0" aria-hidden />
                  全文库列表
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      <div className="mt-12 rounded-2xl border border-slate-800/80 bg-slate-950/40 p-6">
        <p className="text-sm text-slate-400">
          提示：<span className="text-slate-300">社区讨论</span>与
          <span className="text-slate-300">全文库</span>
          会进入同一社区工作台，仅列表数据源不同；单帖分享链接仍为{" "}
          <code className="rounded bg-slate-900 px-1.5 py-0.5 text-xs text-amber-200/90">/forum/post/…</code>。
        </p>
        <Link
          href="/forum"
          className="mt-3 inline-block text-sm font-medium text-amber-400/90 underline-offset-4 hover:text-amber-300 hover:underline"
        >
          打开社区首页
        </Link>
      </div>
    </div>
  );
}
