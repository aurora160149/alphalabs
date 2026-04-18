"use client";

import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ForumToolbarProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onClear: () => void;
  loading?: boolean;
};

/**
 * 搜索工具条：标题与正文关键词过滤（防抖在父级）。
 */
export function ForumToolbar({ query, onQueryChange, onClear, loading }: ForumToolbarProps) {
  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-center"
      onSubmit={(e) => {
        e.preventDefault();
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        <Input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.form?.requestSubmit?.();
            }
          }}
          placeholder="搜索标题或正文…"
          className="pl-10"
          aria-label="搜索帖子"
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-amber-400/80" />
        ) : null}
      </div>
      {query?.length ? (
        <Button type="button" variant="outline" className="shrink-0 gap-2" onClick={onClear}>
          <X className="size-4" />
          清空
        </Button>
      ) : null}
    </form>
  );
}
