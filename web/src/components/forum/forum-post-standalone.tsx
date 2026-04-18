"use client";

import type { FormEvent } from "react";
import { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Bookmark, ExternalLink, Heart, Loader2, Pin, ThumbsDown } from "lucide-react";
import { ForumAuthDialog } from "@/components/forum/forum-auth-dialog";
import { ForumMarkdownBody } from "@/components/forum/forum-markdown-body";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  createAuthHeaders,
  getSessionFromStorage,
  saveSessionToStorage,
  touchForumLastSeen,
} from "@/lib/client-session";
import { forumRequestJson } from "@/lib/forum-client";
import { forumHubPathFromPostQuery } from "@/lib/forum-list-context";
import type { ForumAuthData, ForumAuthPanel, ForumCommentItem, ForumPostItem, ForumUser } from "@/lib/forum-types";
import { formatForumDate, forumDisplayName, isCorpusForumPost } from "@/lib/forum-types";
import { cn } from "@/lib/utils";

type ForumPostStandaloneProps = {
  postId: string;
};

/**
 * 单帖完整页：正文、点赞、评论与登录弹窗（便于分享链接）。
 */
export function ForumPostStandalone({ postId }: ForumPostStandaloneProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const backToForumHref = forumHubPathFromPostQuery(searchParams);
  const [token, setToken] = useState("");
  const [currentUser, setCurrentUser] = useState<ForumUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authPanel, setAuthPanel] = useState<ForumAuthPanel>("login");
  const [feedback, setFeedback] = useState("");

  const [post, setPost] = useState<ForumPostItem | null>(null);
  const [comments, setComments] = useState<ForumCommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const [likeBusy, setLikeBusy] = useState(false);
  const [bookmarkBusy, setBookmarkBusy] = useState(false);
  const [downvoteBusy, setDownvoteBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);

  const isLoggedIn = !!token?.length;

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

  function notify(msg: string) {
    setFeedback(msg);
  }

  async function loadAll() {
    if (!postId?.length) {
      return;
    }
    setLoading(true);
    const headers = token?.length ? createAuthHeaders(token) : {};
    const [detailRes, commentRes] = await Promise.all([
      forumRequestJson<ForumPostItem & { comments?: unknown }>(`/api/posts/${postId}`, { headers }),
      forumRequestJson<{ list: ForumCommentItem[] }>(`/api/posts/${postId}/comments?page=1&pageSize=100`),
    ]);
    setLoading(false);

    if (detailRes?.code !== "OK") {
      setPost(null);
      notify(detailRes?.message ?? "帖子不存在或已下线");
      return;
    }

    const raw = detailRes.data;
    if (raw?.id) {
      const { comments: _commentsFromApi, ...rest } = raw as ForumPostItem & { comments?: unknown };
      void _commentsFromApi;
      setPost(rest as ForumPostItem);
    } else {
      setPost(null);
    }

    if (commentRes?.code === "OK") {
      setComments(commentRes.data?.list ?? []);
    }
  }

  useEffect(() => {
    startTransition(() => {
      void loadAll();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, token]);

  useEffect(() => {
    if (!token?.length) {
      return;
    }
    touchForumLastSeen();
  }, [token, postId]);

  useEffect(() => {
    if (!feedback?.length) {
      return;
    }
    const t = window.setTimeout(() => setFeedback(""), 4800);
    return () => window.clearTimeout(t);
  }, [feedback]);

  async function handleToggleLike() {
    if (post && isCorpusForumPost(post)) {
      notify("全文库条目不支持点赞");
      return;
    }
    if (!post?.id || !token?.length) {
      setAuthOpen(true);
      return;
    }
    setLikeBusy(true);
    const result = await forumRequestJson<{ liked: boolean; likeCount: number }>(`/api/posts/${post.id}/like`, {
      method: "POST",
      headers: createAuthHeaders(token),
    });
    setLikeBusy(false);
    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }
    const { liked, likeCount } = result.data;
    setPost((p) =>
      p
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
        : null,
    );
    notify(liked ? "已点赞" : "已取消点赞");
  }

  async function handleToggleBookmark() {
    if (!post?.id || !token?.length) {
      setAuthOpen(true);
      return;
    }
    setBookmarkBusy(true);
    const result = await forumRequestJson<{ bookmarked: boolean; bookmarkCount: number }>(
      `/api/posts/${post.id}/bookmark`,
      {
        method: "POST",
        headers: createAuthHeaders(token),
      },
    );
    setBookmarkBusy(false);
    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }
    const { bookmarked, bookmarkCount } = result.data;
    setPost((p) =>
      p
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
        : null,
    );
    notify(bookmarked ? "已收藏" : "已取消收藏");
  }

  async function handleToggleDownvote() {
    if (post && isCorpusForumPost(post)) {
      notify("全文库条目不支持踩");
      return;
    }
    if (!post?.id || !token?.length) {
      setAuthOpen(true);
      return;
    }
    setDownvoteBusy(true);
    const result = await forumRequestJson<{ downvoted: boolean; downvoteCount: number }>(
      `/api/posts/${post.id}/downvote`,
      {
        method: "POST",
        headers: createAuthHeaders(token),
      },
    );
    setDownvoteBusy(false);
    if (result?.code !== "OK" || result.data == null) {
      notify(result?.message ?? "操作失败");
      return;
    }
    const { downvoted, downvoteCount } = result.data;
    setPost((p) =>
      p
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
        : null,
    );
    notify(downvoted ? "已记录" : "已取消踩");
  }

  async function handleComment(e: FormEvent) {
    e.preventDefault();
    if (!token?.length || !post?.id) {
      setAuthOpen(true);
      return;
    }
    setCommentBusy(true);
    const result = await forumRequestJson<ForumCommentItem>(`/api/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...createAuthHeaders(token) },
      body: JSON.stringify({ content: commentText }),
    });
    setCommentBusy(false);
    if (result?.code !== "OK") {
      notify(result?.message ?? "评论失败");
      return;
    }
    setCommentText("");
    notify("评论成功");
    await loadAll();
  }

  function handleLoggedIn(data: ForumAuthData) {
    saveSessionToStorage(data.token, data.user);
    setToken(data.token);
    setCurrentUser(data.user);
    setAuthOpen(false);
    notify("登录成功");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 py-24 text-slate-400">
        <Loader2 className="size-6 animate-spin text-amber-400/80" />
        加载中…
      </div>
    );
  }

  if (!post?.id) {
    return (
      <div className="mx-auto max-w-3xl py-16 text-center text-slate-400">
        <p>未找到该帖子</p>
        <Link href={backToForumHref} className={cn(buttonVariants({ variant: "secondary" }), "mt-6 inline-flex")}>
          返回列表
        </Link>
      </div>
    );
  }

  const likes = post.likeCount ?? post._count?.likes ?? 0;
  const bookmarks = post.bookmarkCount ?? post._count?.bookmarks ?? 0;
  const downvotes = post.downvoteCount ?? post._count?.downvotes ?? 0;
  const isCorpus = isCorpusForumPost(post);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link
          href={backToForumHref}
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "inline-flex gap-2 text-slate-400 hover:text-amber-200",
          )}
        >
          <ArrowLeft className="size-4" />
          返回讨论列表
        </Link>
        {post.corpusReaderHref ? (
          <Link
            href={post.corpusReaderHref}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "inline-flex")}
          >
            阅读器目录
          </Link>
        ) : null}
        {!isLoggedIn ? (
          <Button type="button" size="sm" variant="default" onClick={() => setAuthOpen(true)}>
            登录 / 注册
          </Button>
        ) : (
          <span className="text-xs text-slate-500">
            {currentUser ? forumDisplayName(currentUser, "") : null}
          </span>
        )}
      </div>

      {feedback ? (
        <p className="mb-6 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100/95">
          {feedback}
        </p>
      ) : null}

      <article className="rounded-2xl border border-slate-700/50 bg-slate-900/50 p-6 shadow-xl">
        {isCorpus ? (
          <p className="mb-4 rounded-lg border border-violet-600/25 bg-violet-950/30 px-3 py-2 text-sm text-violet-100/90">
            专栏全文库正文：支持收藏与评论；点赞、踩仅适用于社区原创帖。
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {post.isPinned ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">
              <Pin className="size-3.5" />
              置顶
            </span>
          ) : null}
          {post.category?.name ? (
            <span className="rounded-md border border-slate-600/60 px-2 py-0.5 text-xs text-slate-400">{post.category.name}</span>
          ) : null}
          {isCorpus ? (
            <span className="rounded-md border border-violet-600/40 px-2 py-0.5 text-xs text-violet-200/90">全文库</span>
          ) : null}
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{post.title}</h1>
        <p className="mt-2 text-sm text-slate-500">
          {forumDisplayName(post.author)} · {formatForumDate(post.createdAt)}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={post.liked ? "default" : "secondary"}
            className={cn(post.liked && "bg-rose-600/90 hover:bg-rose-500")}
            disabled={likeBusy || isCorpus}
            onClick={() => void handleToggleLike()}
          >
            {likeBusy ? <Loader2 className="size-4 animate-spin" /> : <Heart className={cn("size-4", post.liked && "fill-current")} />}
            {post.liked ? "已赞" : "点赞"} <span className="tabular-nums">({likes})</span>
          </Button>
          <Button
            type="button"
            variant={post.bookmarked ? "default" : "secondary"}
            className={cn(post.bookmarked && "bg-amber-600/85 hover:bg-amber-500")}
            disabled={bookmarkBusy}
            onClick={() => void handleToggleBookmark()}
          >
            {bookmarkBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Bookmark className={cn("size-4", post.bookmarked && "fill-current")} />
            )}
            {post.bookmarked ? "已收藏" : "收藏"} <span className="tabular-nums">({bookmarks})</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            className={cn(
              post.downvoted && "border-rose-700/60 bg-rose-950/50 text-rose-200 hover:bg-rose-900/50",
            )}
            disabled={downvoteBusy || isCorpus}
            onClick={() => void handleToggleDownvote()}
          >
            {downvoteBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ThumbsDown className={cn("size-4", post.downvoted && "fill-current")} />
            )}
            {post.downvoted ? "已踩" : "踩"} <span className="tabular-nums">({downvotes})</span>
          </Button>
        </div>

        <ForumMarkdownBody source={post.content} className="mt-8 text-base" />

        {post.sourceUrl ? (
          <a
            href={post.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-sky-400 hover:text-sky-300"
          >
            <ExternalLink className="size-4" />
            原文链接
          </a>
        ) : null}
      </article>

      <Card className="mt-10 border-slate-700/50 bg-slate-900/40">
        <CardContent className="pt-6">
          <h2 className="text-lg font-semibold text-slate-100">发表评论</h2>
          <form className="mt-4 flex flex-col gap-3" onSubmit={(e) => void handleComment(e)}>
            <Textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={
                isLoggedIn ? (isCorpus ? "针对本篇专栏正文讨论…" : "写下你的看法…") : "登录后评论"
              }
              rows={4}
              required
              disabled={!isLoggedIn || commentBusy}
            />
            <Button type="submit" disabled={!isLoggedIn || commentBusy}>
              {commentBusy ? <Loader2 className="size-4 animate-spin" /> : null}
              发送
            </Button>
          </form>

          <ul className="mt-10 space-y-3">
            {comments.map((c, i) => (
              <li key={c.id} className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 text-sm text-slate-200">
                <p className="text-[10px] uppercase tracking-wide text-slate-500">
                  #{i + 1} · {forumDisplayName(c.author)} · {formatForumDate(c.createdAt)}
                </p>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed">{c.content}</p>
              </li>
            ))}
            {!comments.length ? <li className="py-8 text-center text-slate-500">暂无评论</li> : null}
          </ul>
        </CardContent>
      </Card>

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
