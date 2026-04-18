"use client";

import type { FormEvent } from "react";
import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, LayoutDashboard, Loader2, PenLine, RefreshCw } from "lucide-react";
import { ForumAuthDialog } from "@/components/forum/forum-auth-dialog";
import { ForumFeedList } from "@/components/forum/forum-feed-list";
import { ForumMineSection } from "@/components/forum/forum-mine-section";
import { ForumPostComposer } from "@/components/forum/forum-post-composer";
import { ForumSidebar } from "@/components/forum/forum-sidebar";
import { ForumFeedSourceTabs } from "@/components/forum/forum-feed-source-tabs";
import { ForumToolbar } from "@/components/forum/forum-toolbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  clearSessionStorage,
  createAuthHeaders,
  getSessionFromStorage,
  saveSessionToStorage,
  touchForumLastSeen,
} from "@/lib/client-session";
import { forumRequestJson } from "@/lib/forum-client";
import { COLUMN_CATEGORIES, normalizeForumCategoriesToColumns } from "@/lib/content/column-categories";
import {
  categorySlugFromSearchParams,
  forumHubPath,
  forumListQuerySuffix,
  forumPostPagePath,
} from "@/lib/forum-list-context";
import type {
  ForumAuthData,
  ForumAuthPanel,
  ForumCategoryRow,
  ForumCommentItem,
  ForumFeedMeta,
  ForumFeedSource,
  ForumPostItem,
  ForumPostsPageData,
  ForumUser,
} from "@/lib/forum-types";
import { forumDisplayName, parseForumFeedSource } from "@/lib/forum-types";

const LIST_PAGE_SIZE = 20;

/**
 * 社区首页：筛选与发帖；阅读与评论在独立帖子页完成。
 */
export function ForumWorkbench() {
  const router = useRouter();
  const searchParams = useSearchParams();

  /** 首屏与 SSR 一致，挂载后再读 localStorage，避免 hydration 与 TopNav 登录态不一致 */
  const [token, setToken] = useState("");
  const [currentUser, setCurrentUser] = useState<ForumUser | null>(null);
  const [feedback, setFeedback] = useState("");

  const [authOpen, setAuthOpen] = useState(false);
  const [authPanel, setAuthPanel] = useState<ForumAuthPanel>("login");

  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postCategoryId, setPostCategoryId] = useState("");

  /** 首屏即用 column-categories 六项占位，避免下拉与侧栏在请求前空白；接口成功后再换真实 id 与计数 */
  const [categories, setCategories] = useState<ForumCategoryRow[]>(() =>
    COLUMN_CATEGORIES.map((c) => ({
      id: c.slug,
      slug: c.slug,
      name: c.label,
      sortOrder: c.sortOrder,
      _count: { posts: 0, corpus: 0 },
    })),
  );
  const [activeCategorySlug, setActiveCategorySlug] = useState(() => categorySlugFromSearchParams(searchParams));
  const [feedSource, setFeedSource] = useState<ForumFeedSource>(() => parseForumFeedSource(searchParams.get("source")));
  const [searchInput, setSearchInput] = useState(() => searchParams.get("q")?.trim() ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get("q")?.trim() ?? "");
  const [postTotal, setPostTotal] = useState(0);
  const [feedMeta, setFeedMeta] = useState<ForumFeedMeta | null>(null);
  const [listPage, setListPage] = useState(1);

  const [posts, setPosts] = useState<ForumPostItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);

  /** 发帖区折叠：未登录默认收起，登录后默认展开 */
  const [composerOpen, setComposerOpen] = useState(false);

  const [myPosts, setMyPosts] = useState<ForumPostItem[]>([]);
  const [myComments, setMyComments] = useState<ForumCommentItem[]>([]);

  const [postSubmitting, setPostSubmitting] = useState(false);
  const [mineRefreshing, setMineRefreshing] = useState(false);
  const [likeBusyId, setLikeBusyId] = useState("");
  const [bookmarkBusyId, setBookmarkBusyId] = useState("");
  const [downvoteBusyId, setDownvoteBusyId] = useState("");

  const isLoggedIn = !!token?.length;

  const listQuerySuffix = useMemo(
    () => forumListQuerySuffix(activeCategorySlug, debouncedSearch, feedSource),
    [activeCategorySlug, debouncedSearch, feedSource],
  );

  useEffect(() => {
    function syncSessionFromStorage() {
      const s = getSessionFromStorage();
      setToken(s.token);
      setCurrentUser(s.user);
    }
    syncSessionFromStorage();
    window.addEventListener("forum-session-changed", syncSessionFromStorage);
    return () => window.removeEventListener("forum-session-changed", syncSessionFromStorage);
  }, []);

  /**
   * 顶栏提示文案。
   */
  function notify(message: string) {
    setFeedback(message);
  }

  /**
   * 顶栏提示若干秒后恢复默认文案。
   */
  useEffect(() => {
    if (!feedback?.length) {
      return;
    }
    const timer = window.setTimeout(() => setFeedback(""), 5200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  /**
   * 兼容旧链接 /forum?post=xxx：重定向到独立帖子页并保留筛选参数。
   */
  useEffect(() => {
    const raw = searchParams.get("post")?.trim();
    if (!raw) {
      return;
    }
    const cat = categorySlugFromSearchParams(searchParams);
    const q = searchParams.get("q")?.trim() ?? "";
    const src = parseForumFeedSource(searchParams.get("source"));
    router.replace(forumPostPagePath(raw, cat, q, src));
  }, [searchParams, router]);

  /**
   * 从导航栏 ?auth= 进入时自动打开弹窗；仅去掉 auth 参数，保留 category / q 等。
   */
  useEffect(() => {
    const raw = searchParams.get("auth");
    if (raw === "register") {
      startTransition(() => {
        setAuthPanel("register");
        setAuthOpen(true);
      });
    } else if (raw === "1" || raw === "login") {
      startTransition(() => {
        setAuthPanel("login");
        setAuthOpen(true);
      });
    } else {
      return;
    }
    const p = new URLSearchParams(searchParams.toString());
    p.delete("auth");
    const qs = p.toString();
    router.replace(qs ? `/forum?${qs}` : "/forum", { scroll: false });
  }, [searchParams, router]);

  /**
   * 登录成功后打开发帖区，便于继续操作。
   */
  useEffect(() => {
    if (isLoggedIn) {
      setComposerOpen(true);
    }
  }, [isLoggedIn]);

  /**
   * 弹窗打开时锁定背景滚动，Esc 关闭。
   */
  useEffect(() => {
    if (!authOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAuthOpen(false);
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authOpen]);

  /**
   * 加载专栏列表（与 /blog 六个主题一致）；失败时用本地 slug 占位，避免整页不可用。
   */
  async function fetchCategories() {
    const result = await forumRequestJson<{ list: ForumCategoryRow[] }>("/api/forum/categories");
    if (result?.code === "OK") {
      const list = normalizeForumCategoriesToColumns(result?.data?.list ?? []);
      if (list.length > 0) {
        setCategories(list);
        return;
      }
    }
    setCategories(
      COLUMN_CATEGORIES.map((c) => ({
        id: c.slug,
        slug: c.slug,
        name: c.label,
        sortOrder: c.sortOrder,
        _count: { posts: 0, corpus: 0 },
      })),
    );
    if (result?.code !== "OK") {
      notify(result?.message ?? "专栏暂时无法加载，请点击「刷新列表」或刷新页面重试");
    }
  }

  useEffect(() => {
    startTransition(() => {
      void fetchCategories();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅挂载时拉取板块
  }, []);

  /**
   * 发帖默认选中第一个专栏；列表变化时若当前 id 失效则回退到首项（仅六个标准专栏）。
   */
  useEffect(() => {
    if (!categories.length) {
      return;
    }
    setPostCategoryId((prev) => (prev && categories.some((c) => c.id === prev) ? prev : categories[0].id));
  }, [categories]);

  /**
   * 进入社区工作台即视为已读互动，更新顶栏红点基准时间。
   */
  useEffect(() => {
    if (!token?.length) {
      return;
    }
    touchForumLastSeen();
  }, [token]);

  /**
   * 搜索防抖。
   */
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 320);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  /**
   * 地址栏为单一真相：前进/后退、侧栏 Link、replace 后统一把专栏 / 数据源 / 搜索词写回 state。
   */
  useEffect(() => {
    const cat = categorySlugFromSearchParams(searchParams);
    const src = parseForumFeedSource(searchParams.get("source"));
    const q = searchParams.get("q")?.trim() ?? "";
    startTransition(() => {
      setActiveCategorySlug(cat);
      setFeedSource(src);
      setSearchInput(q);
      setDebouncedSearch(q);
    });
  }, [searchParams]);

  /**
   * 搜索防抖后再写回地址栏（避免与侧栏 Link 的「state 回写 URL」打架导致来回 replace）。
   */
  useEffect(() => {
    if (searchParams.get("post")?.trim()) {
      return;
    }
    const curQ = searchParams.get("q")?.trim() ?? "";
    if (debouncedSearch === curQ) {
      return;
    }
    const cat = categorySlugFromSearchParams(searchParams);
    const src = parseForumFeedSource(searchParams.get("source"));
    router.replace(forumHubPath(cat, debouncedSearch, src), { scroll: false });
  }, [debouncedSearch, router, searchParams]);

  /**
   * 换专栏、搜索或数据源时回到第一页。
   */
  useEffect(() => {
    setListPage(1);
  }, [activeCategorySlug, debouncedSearch, feedSource]);

  const fetchPosts = useCallback(async () => {
    setPostsLoading(true);
    const pageToRequest = feedSource === "all" ? 1 : listPage;
    const params = new URLSearchParams({
      page: String(pageToRequest),
      pageSize: String(LIST_PAGE_SIZE),
    });
    if (activeCategorySlug !== "all") {
      params.set("category", activeCategorySlug);
    }
    if (debouncedSearch.length) {
      params.set("q", debouncedSearch);
    }
    if (feedSource !== "all") {
      params.set("source", feedSource);
    }
    const result = await forumRequestJson<ForumPostsPageData>(`/api/posts?${params}`);
    setPostsLoading(false);

    if (result?.code !== "OK") {
      notify(result?.message ?? "获取帖子列表失败");
      setFeedMeta(null);
      return;
    }

    setPosts(result?.data?.list ?? []);
    setPostTotal(result?.data?.total ?? 0);
    setFeedMeta(result?.data?.feedMeta ?? null);
  }, [activeCategorySlug, debouncedSearch, feedSource, listPage]);

  useEffect(() => {
    startTransition(() => {
      void fetchPosts();
    });
  }, [fetchPosts]);

  /**
   * 已登录时同步「我的」数据（清空在退出时由 handleLogout 处理）。
   */
  useEffect(() => {
    if (!token?.length) {
      return;
    }
    void fetchMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- token 变化时拉取「我的」
  }, [token]);

  /**
   * 打开认证弹窗。
   */
  function openAuthDialog(panel: ForumAuthPanel) {
    setAuthPanel(panel);
    setAuthOpen(true);
  }

  /**
   * 点赞 / 取消赞。
   */
  async function handleToggleLike(postId: string) {
    if (!token?.length) {
      notify("请先登录再点赞");
      openAuthDialog("login");
      return;
    }

    setLikeBusyId(postId);
    const result = await forumRequestJson<{ liked: boolean; likeCount: number }>(`/api/posts/${postId}/like`, {
      method: "POST",
      headers: createAuthHeaders(token),
    });
    setLikeBusyId("");

    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }

    const { liked, likeCount } = result.data;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              liked,
              likeCount,
              _count: {
                comments: p._count?.comments ?? 0,
                likes: likeCount,
                bookmarks: p._count?.bookmarks ?? p.bookmarkCount,
                downvotes: p._count?.downvotes ?? p.downvoteCount,
              },
            }
          : p,
      ),
    );
    notify(liked ? "已点赞" : "已取消点赞");
  }

  /**
   * 收藏 / 取消收藏。
   */
  async function handleToggleBookmark(postId: string) {
    if (!token?.length) {
      notify("请先登录再收藏");
      openAuthDialog("login");
      return;
    }

    setBookmarkBusyId(postId);
    const result = await forumRequestJson<{ bookmarked: boolean; bookmarkCount: number }>(
      `/api/posts/${postId}/bookmark`,
      {
        method: "POST",
        headers: createAuthHeaders(token),
      },
    );
    setBookmarkBusyId("");

    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }

    const { bookmarked, bookmarkCount } = result.data;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              bookmarked,
              bookmarkCount,
              _count: {
                comments: p._count?.comments ?? 0,
                likes: p._count?.likes ?? p.likeCount ?? 0,
                bookmarks: bookmarkCount,
                downvotes: p._count?.downvotes ?? p.downvoteCount,
              },
            }
          : p,
      ),
    );
    notify(bookmarked ? "已收藏" : "已取消收藏");
  }

  /**
   * 踩 / 取消踩。
   */
  async function handleToggleDownvote(postId: string) {
    if (!token?.length) {
      notify("请先登录");
      openAuthDialog("login");
      return;
    }

    setDownvoteBusyId(postId);
    const result = await forumRequestJson<{ downvoted: boolean; downvoteCount: number }>(
      `/api/posts/${postId}/downvote`,
      {
        method: "POST",
        headers: createAuthHeaders(token),
      },
    );
    setDownvoteBusyId("");

    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }

    const { downvoted, downvoteCount } = result.data;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              downvoted,
              downvoteCount,
              _count: {
                comments: p._count?.comments ?? 0,
                likes: p._count?.likes ?? p.likeCount ?? 0,
                bookmarks: p._count?.bookmarks ?? p.bookmarkCount,
                downvotes: downvoteCount,
              },
            }
          : p,
      ),
    );
    notify(downvoted ? "已记录" : "已取消踩");
  }

  async function fetchMine() {
    if (!token?.length) {
      return;
    }

    const headers = createAuthHeaders(token);
    const [myPostsResult, myCommentsResult] = await Promise.all([
      forumRequestJson<{ list: ForumPostItem[] }>("/api/me/posts?page=1&pageSize=20", { headers }),
      forumRequestJson<{ list: ForumCommentItem[] }>("/api/me/comments?page=1&pageSize=20", { headers }),
    ]);

    if (myPostsResult?.code === "OK") {
      setMyPosts(myPostsResult?.data?.list ?? []);
    }

    if (myCommentsResult?.code === "OK") {
      setMyComments(myCommentsResult?.data?.list ?? []);
    }
  }

  /**
   * 登录成功：写会话、刷新顶栏、拉取我的。
   */
  function handleLoggedIn(data: ForumAuthData) {
    saveSessionToStorage(data.token, data.user);
    setToken(data.token);
    setCurrentUser(data.user);
    notify("登录成功");
    setAuthOpen(false);
    router.refresh();
  }

  function handleLogout() {
    clearSessionStorage();
    setToken("");
    setCurrentUser(null);
    setMyPosts([]);
    setMyComments([]);
    notify("已退出登录");
    router.refresh();
  }

  async function handleRefreshMine() {
    if (!token?.length) {
      return;
    }
    setMineRefreshing(true);
    await fetchMine();
    setMineRefreshing(false);
    notify("已刷新我的内容");
  }

  /**
   * 提交新帖成功后跳转独立帖子页。
   */
  async function handleCreatePost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token?.length) {
      notify("请先登录再发帖");
      openAuthDialog("login");
      return;
    }
    if (!postCategoryId?.length || !categories.some((c) => c.id === postCategoryId)) {
      notify("请先选择专栏（六个主题之一）");
      return;
    }

    setPostSubmitting(true);
    const result = await forumRequestJson<ForumPostItem>("/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...createAuthHeaders(token),
      },
      body: JSON.stringify({
        title: postTitle,
        content: postContent,
        categoryId: postCategoryId,
      }),
    });
    setPostSubmitting(false);

    if (result?.code !== "OK") {
      notify(result?.message ?? "发帖失败");
      return;
    }

    const created = result.data as ForumPostItem | undefined;
    const newId = created?.id?.trim() ?? "";

    setPostTitle("");
    setPostContent("");
    setPostCategoryId(categories[0]?.id ?? "");
    notify("发帖成功");
    await fetchPosts();
    await fetchCategories();
    await fetchMine();

    if (newId) {
      setComposerOpen(false);
      router.push(forumPostPagePath(newId, activeCategorySlug, debouncedSearch, feedSource));
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6">
      <Card className="overflow-hidden border-amber-500/15 bg-gradient-to-br from-slate-900/90 via-slate-950/90 to-slate-950">
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <LayoutDashboard className="size-6" aria-hidden />
              </div>
              <div>
                <CardTitle className="text-2xl font-semibold tracking-tight">社区</CardTitle>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
                  左侧点主题为<strong className="font-medium text-slate-300">社区讨论</strong>，点
                  <strong className="font-medium text-amber-400/90">专栏长文</strong>
                  为全文库；中间列表与顶部「列表内容」标签联动。点击条目进入独立页阅读与评论。下方可发帖；注册成功后会自动登录。
                </p>
                <div className="mt-2 text-sm text-slate-400">
                  <span className="text-slate-500">当前：</span>
                  <span className="text-slate-300">
                    {currentUser ? forumDisplayName(currentUser, "访客") : "访客"}
                  </span>
                  {currentUser?.role ? (
                    <Badge variant="muted" className="ml-2 align-middle">
                      {currentUser.role}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!isLoggedIn ? (
                <Button type="button" variant="default" onClick={() => openAuthDialog("login")}>
                  登录 / 注册
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void fetchCategories();
                  void fetchPosts();
                }}
                disabled={postsLoading}
              >
                {postsLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                刷新列表
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleRefreshMine()}
                disabled={!isLoggedIn || mineRefreshing}
              >
                {mineRefreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                刷新我的
              </Button>
              <Button type="button" variant="outline" onClick={handleLogout} disabled={!isLoggedIn}>
                退出
              </Button>
            </div>
          </div>
          {feedback ? (
            <p
              className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm leading-relaxed text-amber-50/95"
              role="status"
              aria-live="polite"
            >
              {feedback}
            </p>
          ) : null}
        </CardHeader>
      </Card>

      <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-start">
        <ForumSidebar
          categories={categories}
          activeCategorySlug={activeCategorySlug}
          feedSource={feedSource}
          searchQuery={searchInput}
          postTotal={postTotal}
          loading={postsLoading}
        />

        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <ForumToolbar
            query={searchInput}
            onQueryChange={setSearchInput}
            onClear={() => setSearchInput("")}
            loading={postsLoading}
          />

          <ForumFeedSourceTabs
            value={feedSource}
            disabled={postsLoading}
            onChange={(next) => {
              const cat = categorySlugFromSearchParams(searchParams);
              const q = searchParams.get("q")?.trim() ?? "";
              router.replace(forumHubPath(cat, q, next), { scroll: false });
            }}
          />

          {feedMeta?.feedMergeCapped && feedMeta.source === "all" ? (
            <p className="rounded-lg border border-sky-500/20 bg-sky-950/25 px-3 py-2 text-xs leading-relaxed text-sky-100/85">
              「全部」为社区帖与全文库的合并预览，当前页只展示其中一部分；需要逐条翻遍时可切换到「仅社区帖」或「仅全文库」。左侧数字仍为库内真实合计。
            </p>
          ) : null}

          {feedSource !== "all" && postTotal > LIST_PAGE_SIZE ? (
            <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-slate-800/70 bg-slate-950/30 px-3 py-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={postsLoading || listPage <= 1}
                onClick={() => setListPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                上一页
              </Button>
              <span className="text-xs tabular-nums text-slate-500">
                第 {listPage} / {Math.max(1, Math.ceil(postTotal / LIST_PAGE_SIZE))} 页 · 共 {postTotal} 条
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={
                  postsLoading || listPage >= Math.max(1, Math.ceil(postTotal / LIST_PAGE_SIZE))
                }
                onClick={() => setListPage((p) => p + 1)}
              >
                下一页
                <ChevronRight className="size-4" />
              </Button>
            </div>
          ) : null}

          <div id="forum-thread-anchor" className="scroll-mt-24">
            <ForumFeedList
              posts={posts}
              postsLoading={postsLoading}
              listQuerySuffix={listQuerySuffix}
              onToggleLike={(id) => void handleToggleLike(id)}
              onToggleBookmark={(id) => void handleToggleBookmark(id)}
              onToggleDownvote={(id) => void handleToggleDownvote(id)}
              likeBusyId={likeBusyId}
              bookmarkBusyId={bookmarkBusyId}
              downvoteBusyId={downvoteBusyId}
              isLoggedIn={isLoggedIn}
            />
          </div>

          <details
            className="group rounded-2xl border border-amber-500/20 bg-slate-950/35 open:border-amber-500/35 open:shadow-md open:shadow-amber-500/5"
            open={composerOpen}
            onToggle={(e) => setComposerOpen(e.currentTarget.open)}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-slate-100 [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2 text-base font-medium">
                <PenLine className="size-4 shrink-0 text-amber-400/90" aria-hidden />
                发表新帖
                <span className="text-xs font-normal text-slate-500">
                  {isLoggedIn ? "（登录态）" : "（登录后可选专栏发布）"}
                </span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <div className="border-t border-slate-800/70 px-1 pb-3 pt-1 sm:px-2">
              <ForumPostComposer
                categories={categories}
                categoryId={postCategoryId}
                onCategoryChange={setPostCategoryId}
                title={postTitle}
                content={postContent}
                onTitleChange={setPostTitle}
                onContentChange={setPostContent}
                onSubmit={handleCreatePost}
                isLoggedIn={isLoggedIn}
                submitting={postSubmitting}
                cardClassName="border-0 bg-transparent shadow-none"
              />
            </div>
          </details>

          <ForumMineSection myPosts={myPosts} myComments={myComments} />
        </div>
      </div>

      <ForumAuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        panel={authPanel}
        onPanelChange={setAuthPanel}
        onLoggedIn={handleLoggedIn}
        onNotify={notify}
      />
    </div>
  );
}
