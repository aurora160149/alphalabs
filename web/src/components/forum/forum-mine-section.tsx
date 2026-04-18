"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ForumCommentItem, ForumPostItem } from "@/lib/forum-types";
import { formatForumDate } from "@/lib/forum-types";

type ForumMineSectionProps = {
  myPosts: ForumPostItem[];
  myComments: ForumCommentItem[];
};

/**
 * 「我的帖子 / 我的评论」双栏概览。
 */
export function ForumMineSection({ myPosts, myComments }: ForumMineSectionProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="border-slate-700/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">我的帖子</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex max-h-[320px] flex-col gap-2 overflow-y-auto pr-1">
            {myPosts.map((post) => (
              <li
                key={post.id}
                className="rounded-xl border border-slate-800/80 bg-slate-950/30 px-3 py-3 transition hover:border-slate-700/90"
              >
                <Link
                  href={`/forum/post/${encodeURIComponent(post.id)}`}
                  className="block font-medium text-slate-100 outline-none ring-offset-2 ring-offset-slate-950 hover:text-amber-200/95 focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-amber-500/40"
                >
                  {post.title}
                </Link>
                <p className="mt-1 text-xs text-slate-500">
                  评论 {post._count?.comments ?? 0} · {formatForumDate(post.updatedAt)}
                </p>
              </li>
            ))}
            {!myPosts.length && <li className="py-8 text-center text-sm text-slate-500">登录后发帖会出现在这里</li>}
          </ul>
        </CardContent>
      </Card>

      <Card className="border-slate-700/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">我的评论</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex max-h-[320px] flex-col gap-2 overflow-y-auto pr-1">
            {myComments.map((comment) => (
              <li
                key={comment.id}
                className="rounded-xl border border-slate-800/80 bg-slate-950/30 px-3 py-3 text-sm"
              >
                <p className="line-clamp-3 whitespace-pre-wrap text-slate-200">{comment.content}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {comment.post?.id ? (
                    <Link
                      href={`/forum/post/${encodeURIComponent(comment.post.id)}`}
                      className="text-slate-400 underline-offset-2 hover:text-amber-200/90 hover:underline"
                    >
                      {comment.post?.title ?? "—"}
                    </Link>
                  ) : (
                    (comment.post?.title ?? "—")
                  )}
                  {" · "}
                  {formatForumDate(comment.createdAt)}
                </p>
              </li>
            ))}
            {!myComments.length && (
              <li className="py-8 text-center text-sm text-slate-500">登录后评论会出现在这里</li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
