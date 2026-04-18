"use client";

import Link from "next/link";
import { Bookmark, ChevronRight, Heart, Loader2, MessageCircle, Pin, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ForumPostItem } from "@/lib/forum-types";
import { formatForumDate, forumDisplayName, forumPostExcerpt, isCorpusForumPost } from "@/lib/forum-types";
import { cn } from "@/lib/utils";

type ForumFeedListProps = {
  posts: ForumPostItem[];
  postsLoading: boolean;
  /** 与当前筛选一致的查询串，形如 ?category=…&q=…&source=… */
  listQuerySuffix: string;
  onToggleLike: (postId: string) => void | Promise<void>;
  onToggleBookmark: (postId: string) => void | Promise<void>;
  onToggleDownvote: (postId: string) => void | Promise<void>;
  likeBusyId: string;
  bookmarkBusyId: string;
  downvoteBusyId: string;
  isLoggedIn: boolean;
};

function likeCountOf(post: ForumPostItem): number {
  return post.likeCount ?? post._count?.likes ?? 0;
}

function bookmarkCountOf(post: ForumPostItem): number {
  return post.bookmarkCount ?? post._count?.bookmarks ?? 0;
}

function downvoteCountOf(post: ForumPostItem): number {
  return post.downvoteCount ?? post._count?.downvotes ?? 0;
}

/**
 * 社区流列表：点击进入独立帖子页阅读与评论；列表保留快捷赞/藏/踩。
 */
export function ForumFeedList({
  posts,
  postsLoading,
  listQuerySuffix,
  onToggleLike,
  onToggleBookmark,
  onToggleDownvote,
  likeBusyId,
  bookmarkBusyId,
  downvoteBusyId,
  isLoggedIn,
}: ForumFeedListProps) {
  return (
    <Card className="min-w-0 overflow-hidden border-slate-700/50 shadow-lg shadow-black/20">
      <CardHeader className="border-b border-slate-800/80 bg-slate-950/40 pb-4">
        <CardTitle className="flex items-center gap-2 text-xl text-slate-50">
          <MessageCircle className="size-5 text-amber-400/90" aria-hidden />
          讨论流
        </CardTitle>
        <CardDescription className="text-slate-400">
          点击卡片进入独立页面查看全文、评论与收藏。列表可快速点赞（社区帖）或收藏（含专栏全文库）。
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {postsLoading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <Loader2 className="size-5 animate-spin text-amber-400/80" />
            加载中…
          </div>
        ) : (
          <ul className="divide-y divide-slate-800/90">
            {posts.map((post) => {
              const isCorpus = isCorpusForumPost(post);
              const likes = likeCountOf(post);
              const bookmarks = bookmarkCountOf(post);
              const downvotes = downvoteCountOf(post);
              const liked = post.liked === true;
              const comments = post._count?.comments ?? 0;
              const postPath = `/forum/post/${encodeURIComponent(post.id)}${listQuerySuffix}`;

              return (
                <li key={post.id} className="transition-colors hover:bg-slate-900/40">
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-stretch sm:gap-4 sm:p-5">
                    <Link
                      href={postPath}
                      className="group min-w-0 flex-1 rounded-xl outline-none ring-offset-2 ring-offset-slate-950 focus-visible:ring-2 focus-visible:ring-amber-500/35"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {post.isPinned ? (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-300">
                            <Pin className="size-3 shrink-0" />
                            置顶
                          </span>
                        ) : null}
                        {post.category?.name ? (
                          <span className="rounded-md border border-slate-600/50 bg-slate-900/60 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {post.category.name}
                          </span>
                        ) : null}
                        {isCorpus ? (
                          <span className="rounded-md border border-violet-600/35 bg-violet-950/40 px-1.5 py-0.5 text-[10px] text-violet-200/90">
                            全文库
                          </span>
                        ) : null}
                        {post.sourceUrl && !isCorpus ? (
                          <span className="rounded-md border border-sky-600/30 bg-sky-950/35 px-1.5 py-0.5 text-[10px] text-sky-300/90">
                            摘录
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-2 text-[17px] font-semibold leading-snug tracking-tight text-slate-50 sm:text-lg">
                        {post.title}
                        <ChevronRight
                          className="ml-1 inline-block size-4 align-text-bottom text-slate-600 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                          aria-hidden
                        />
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">
                        {forumPostExcerpt(post.content, 160)}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <span className="text-slate-400">{forumDisplayName(post.author)}</span>
                        <span className="text-slate-600">·</span>
                        <span className="tabular-nums">{formatForumDate(post.createdAt)}</span>
                        <span className="hidden sm:inline text-slate-600">·</span>
                        <span className="flex flex-wrap gap-2 text-[11px] tabular-nums text-slate-500">
                          <span className="rounded bg-slate-900/80 px-1.5 py-0.5 ring-1 ring-slate-800/80">
                            评论 {comments}
                          </span>
                          <span className="rounded bg-slate-900/80 px-1.5 py-0.5 ring-1 ring-slate-800/80">
                            赞 {likes}
                          </span>
                          <span className="rounded bg-slate-900/80 px-1.5 py-0.5 ring-1 ring-slate-800/80">
                            藏 {bookmarks}
                          </span>
                          <span className="rounded bg-slate-900/80 px-1.5 py-0.5 ring-1 ring-slate-800/80">
                            踩 {downvotes}
                          </span>
                        </span>
                      </div>
                    </Link>

                    <div
                      className="flex shrink-0 flex-row items-center justify-end gap-1 border-t border-slate-800/80 pt-3 sm:w-[8.5rem] sm:flex-col sm:justify-center sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex gap-1 sm:flex-col sm:items-stretch">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className={cn(
                            "size-10 rounded-lg text-slate-400 hover:text-rose-300",
                            liked && "text-rose-400",
                          )}
                          disabled={!isLoggedIn || likeBusyId === post.id || isCorpus}
                          aria-label={liked ? "取消赞" : "点赞"}
                          onClick={() => void onToggleLike(post.id)}
                        >
                          {likeBusyId === post.id ? (
                            <Loader2 className="size-5 animate-spin" />
                          ) : (
                            <Heart className={cn("size-5", liked && "fill-current")} />
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className={cn(
                            "size-10 rounded-lg text-slate-400 hover:text-amber-300",
                            post.bookmarked === true && "text-amber-400",
                          )}
                          disabled={!isLoggedIn || bookmarkBusyId === post.id}
                          aria-label={post.bookmarked ? "取消收藏" : "收藏"}
                          onClick={() => void onToggleBookmark(post.id)}
                        >
                          {bookmarkBusyId === post.id ? (
                            <Loader2 className="size-5 animate-spin" />
                          ) : (
                            <Bookmark className={cn("size-5", post.bookmarked === true && "fill-current")} />
                          )}
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className={cn(
                            "size-10 rounded-lg text-slate-400 hover:text-slate-200",
                            post.downvoted && "text-rose-300",
                          )}
                          disabled={!isLoggedIn || downvoteBusyId === post.id || isCorpus}
                          aria-label="踩"
                          onClick={() => void onToggleDownvote(post.id)}
                        >
                          {downvoteBusyId === post.id ? (
                            <Loader2 className="size-5 animate-spin" />
                          ) : (
                            <ThumbsDown className={cn("size-5", post.downvoted && "fill-current")} />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
            {!posts.length ? (
              <li className="px-6 py-16 text-center">
                <p className="text-sm text-slate-500">当前筛选下暂无条目</p>
                <p className="mt-2 text-xs text-slate-600">试试其他专栏、清空搜索，或切换「仅社区帖 / 仅全文库」</p>
              </li>
            ) : null}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
