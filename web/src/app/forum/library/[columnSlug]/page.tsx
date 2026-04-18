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
    return { title: "全文库" };
  }
  return {
    title: `${columnLabelFor(slug)} · 专栏全文库`,
    description: `浏览「${columnLabelFor(slug)}」主题下的文库长文与虚拟帖`,
  };
}

/**
 * 将 /forum/library/[columnSlug] 统一到工作台 query（source=corpus）。
 */
export default async function ForumLibraryColumnPage({ params, searchParams }: PageProps) {
  const { columnSlug } = await params;
  const slug = parseColumnSlugParam(columnSlug);
  if (!slug) {
    notFound();
  }
  const q = (await searchParams).q?.trim() ?? "";
  redirect(forumHubPath(slug, q, "corpus"));
}
