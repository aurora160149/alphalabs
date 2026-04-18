"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SessionData } from "@/lib/client-session";
import {
  clearSessionStorage,
  createAuthHeaders,
  getForumLastSeenIso,
  getSessionFromStorage,
} from "@/lib/client-session";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "首页" },
  { href: "/blog", label: "专栏" },
  { href: "/columns", label: "六主题" },
  { href: "/reader/vue3js-interview", label: "面试库" },
  { href: "/reader/shanyue-deploy", label: "部署原文" },
  { href: "/forum", label: "社区" },
] as const;

/**
 * 顶栏展示名：避免 username 为空或与 SSR 不一致；不用模板拼接以免出现 "null" + email。
 */
function navUserLabel(session: SessionData): string {
  const u = session?.user;
  if (!u) return "访客";
  const name = u.username?.trim();
  if (name) return name;
  const email = u.email?.trim();
  if (email) return email;
  return "访客";
}

/**
 * 顶部导航：玻璃拟态 + 主站入口。
 */
export function TopNav() {
  const router = useRouter();
  /** 与 SSR 首屏一致，挂载后再读 localStorage，消除 hydration mismatch */
  const [sessionLabel, setSessionLabel] = useState("访客");
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [forumActivityDot, setForumActivityDot] = useState(false);

  /**
   * 客户端挂载后同步登录态；登录/退出会派发 forum-session-changed。
   */
  useEffect(() => {
    function syncAuthFromStorage() {
      const session = getSessionFromStorage();
      setSessionLabel(navUserLabel(session));
      setIsLoggedIn(!!session?.token?.length);
    }
    syncAuthFromStorage();
    window.addEventListener("forum-session-changed", syncAuthFromStorage);
    return () => window.removeEventListener("forum-session-changed", syncAuthFromStorage);
  }, []);

  /**
   * 已登录时轮询「他人评论我的帖」未读数量，用于社区入口红点。
   */
  useEffect(() => {
    let cancelled = false;

    async function refreshForumDot() {
      const { token } = getSessionFromStorage();
      if (!token?.length) {
        if (!cancelled) {
          setForumActivityDot(false);
        }
        return;
      }
      const since = getForumLastSeenIso();
      try {
        const res = await fetch(`/api/me/activity-since?since=${encodeURIComponent(since)}`, {
          headers: createAuthHeaders(token),
        });
        const json = (await res.json()) as { code?: string; data?: { count?: number } };
        if (!cancelled) {
          const n = json?.code === "OK" ? (json?.data?.count ?? 0) : 0;
          setForumActivityDot(n > 0);
        }
      } catch {
        if (!cancelled) {
          setForumActivityDot(false);
        }
      }
    }

    void refreshForumDot();
    const onSession = () => void refreshForumDot();
    const onActivity = () => void refreshForumDot();
    window.addEventListener("forum-session-changed", onSession);
    window.addEventListener("forum-activity-updated", onActivity);
    const interval = window.setInterval(() => void refreshForumDot(), 90_000);
    return () => {
      cancelled = true;
      window.removeEventListener("forum-session-changed", onSession);
      window.removeEventListener("forum-activity-updated", onActivity);
      window.clearInterval(interval);
    };
  }, []);

  function handleLogout() {
    clearSessionStorage();
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-slate-950/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="text-lg font-semibold tracking-tight text-white transition hover:text-amber-200"
        >
          Alpha<span className="text-amber-400">Labs</span>
        </Link>

        <nav className="hidden flex-1 flex-wrap items-center gap-1 sm:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "relative rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.04] hover:text-amber-100",
              )}
            >
              {link.label}
              {link.href === "/forum" && forumActivityDot ? (
                <span
                  className="absolute right-1.5 top-1.5 size-2 rounded-full bg-rose-500 shadow shadow-rose-500/50"
                  aria-label="社区有新互动"
                />
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden max-w-[140px] truncate text-xs text-slate-500 sm:inline">{sessionLabel}</span>
          <Link href={isLoggedIn ? "/forum" : "/forum?auth=1"}>
            <Button size="sm" variant="secondary" type="button">
              {isLoggedIn ? "工作台" : "登录 / 注册"}
            </Button>
          </Link>
          <Button
            size="sm"
            variant="ghost"
            type="button"
            className="hidden text-slate-400 sm:inline-flex"
            onClick={handleLogout}
            disabled={!isLoggedIn}
          >
            退出
          </Button>
        </div>
      </div>
    </header>
  );
}
