"use client";

import type { ForumFeedSource } from "@/lib/forum-types";
import { cn } from "@/lib/utils";

type ForumFeedSourceTabsProps = {
  value: ForumFeedSource;
  onChange: (next: ForumFeedSource) => void;
  disabled?: boolean;
};

const OPTIONS: { id: ForumFeedSource; label: string; hint: string }[] = [
  { id: "all", label: "全部", hint: "社区帖与全文库合并（有展示上限）" },
  { id: "forum", label: "仅社区帖", hint: "仅用户发帖，分页与库内一致" },
  { id: "corpus", label: "仅全文库", hint: "仅导入文库，分页与库内一致" },
];

/**
 * 列表数据源切换：与 GET /api/posts?source= 对齐。
 */
export function ForumFeedSourceTabs({ value, onChange, disabled }: ForumFeedSourceTabsProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-slate-500">列表内容</p>
      <div
        className="flex flex-wrap gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 p-1.5"
        role="tablist"
        aria-label="讨论列表数据源"
      >
        {OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={opt.hint}
              disabled={disabled}
              onClick={() => onChange(opt.id)}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50",
                active
                  ? "bg-amber-500/20 text-amber-100 shadow-sm shadow-amber-500/10"
                  : "text-slate-400 hover:bg-slate-900/60 hover:text-slate-200",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
