"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ForumMarkdownBody } from "@/components/forum/forum-markdown-body";
import { VALIDATION_LIMIT } from "@/lib/api-constants";
import type { ForumCategoryRow } from "@/lib/forum-types";
import { cn } from "@/lib/utils";

type ForumPostComposerProps = {
  categories: ForumCategoryRow[];
  categoryId: string;
  onCategoryChange: (categoryId: string) => void;
  title: string;
  content: string;
  onTitleChange: (value: string) => void;
  onContentChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  isLoggedIn: boolean;
  submitting: boolean;
  /** 外层 Card 附加 class（用于嵌入折叠容器等） */
  cardClassName?: string;
};

/**
 * 发帖表单：标题字数提示、未登录时引导点击主按钮的说明。
 */
export function ForumPostComposer({
  categories,
  categoryId,
  onCategoryChange,
  title,
  content,
  onTitleChange,
  onContentChange,
  onSubmit,
  isLoggedIn,
  submitting,
  cardClassName,
}: ForumPostComposerProps) {
  const titleLeft = Math.max(0, VALIDATION_LIMIT.POST_TITLE_MAX - title.length);
  const [bodyTab, setBodyTab] = useState<"edit" | "preview">("edit");

  return (
    <Card className={cn("border-amber-500/15 bg-slate-900/35", cardClassName)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-xl">发帖</CardTitle>
        <CardDescription>
          {isLoggedIn
            ? "须从与「专栏」相同的六个主题中选一栏，不可未分类。"
            : "请先点击上方「登录 / 注册」，再发布帖子。"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={(e) => void onSubmit(e)}>
          <div className="space-y-1.5">
            <label htmlFor="forum-post-category" className="text-xs font-medium text-slate-400">
              专栏（与 /blog 一致）
            </label>
            <select
              id="forum-post-category"
              className="flex h-11 w-full rounded-xl border border-slate-700/80 bg-slate-950/40 px-3 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 disabled:cursor-not-allowed disabled:opacity-50"
              value={categoryId}
              onChange={(e) => onCategoryChange(e.target.value)}
              disabled={!isLoggedIn || submitting || !categories.length}
              required={categories.length > 0}
            >
              {!categories.length ? (
                <option value="">暂无专栏选项</option>
              ) : (
                categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="forum-post-title" className="text-xs font-medium text-slate-400">
                标题
              </label>
              <span className="text-xs tabular-nums text-slate-500">
                还可输入 {titleLeft} 字
              </span>
            </div>
            <Input
              id="forum-post-title"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="简明扼要的标题"
              required
              maxLength={VALIDATION_LIMIT.POST_TITLE_MAX}
              disabled={!isLoggedIn || submitting}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="forum-post-body" className="text-xs font-medium text-slate-400">
                正文（支持 Markdown）
              </label>
              <div className="flex rounded-lg border border-slate-700/80 p-0.5 text-[11px]">
                <button
                  type="button"
                  className={cn(
                    "rounded-md px-2 py-1 transition",
                    bodyTab === "edit" ? "bg-slate-700/80 text-slate-100" : "text-slate-500 hover:text-slate-300",
                  )}
                  onClick={() => setBodyTab("edit")}
                >
                  编辑
                </button>
                <button
                  type="button"
                  className={cn(
                    "rounded-md px-2 py-1 transition",
                    bodyTab === "preview" ? "bg-slate-700/80 text-slate-100" : "text-slate-500 hover:text-slate-300",
                  )}
                  onClick={() => setBodyTab("preview")}
                >
                  预览
                </button>
              </div>
            </div>
            <div className={bodyTab === "edit" ? "block" : "hidden"}>
              <Textarea
                id="forum-post-body"
                value={content}
                onChange={(e) => onContentChange(e.target.value)}
                placeholder="正文支持 Markdown：标题、列表、链接、代码块等"
                rows={8}
                required
                minLength={VALIDATION_LIMIT.POST_CONTENT_MIN}
                disabled={!isLoggedIn || submitting}
              />
            </div>
            <div
              className={bodyTab === "preview" ? "block min-h-[200px] rounded-xl border border-slate-700/80 bg-slate-950/50 p-4" : "hidden"}
              aria-live="polite"
            >
              {content?.trim()?.length ? (
                <ForumMarkdownBody source={content} />
              ) : (
                <p className="text-sm text-slate-500">暂无内容，切换到「编辑」输入正文。</p>
              )}
            </div>
          </div>
          <Button
            type="submit"
            className="w-full sm:w-auto"
            disabled={!isLoggedIn || submitting || !categoryId?.length || !categories.length}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                发布中…
              </>
            ) : (
              "发布帖子"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
