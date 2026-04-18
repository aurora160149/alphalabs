import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { columnLabelFor } from "@/lib/content/column-categories";
import { forumHubPath } from "@/lib/forum-list-context";
import { parseColumnSlugParam } from "@/lib/forum-routes";

type PageProps = {
  params: Promise<{ columnSlug: string }>;
  searchParams: Promise<{ q?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { columnSlug } = await params;
  const slug = parseColumnSlugParam(columnSlug);
  if (!slug) {
    return { title: "讨论" };
  }
  return {
    title: `${columnLabelFor(slug)} · 社区讨论`,
    description: `查看「${columnLabelFor(slug)}」主题下的社区发帖与讨论`,
  };
}

/**
 * 将 /forum/discuss/[columnSlug] 统一到工作台 query（便于分享与筛选状态一致）。
 */
export default async function ForumDiscussColumnPage({ params, searchParams }: PageProps) {
  const { columnSlug } = await params;
  const slug = parseColumnSlugParam(columnSlug);
  if (!slug) {
    notFound();
  }
  const q = (await searchParams).q?.trim() ?? "";
  redirect(forumHubPath(slug, q, "forum"));
}
