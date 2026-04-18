import type { Metadata } from "next";
import { Suspense } from "react";
import { ForumPostStandalone } from "@/components/forum/forum-post-standalone";
import { Loader2 } from "lucide-react";
import { getSiteUrl } from "@/lib/site-url";

type PageProps = {
  params: Promise<{ postId: string }>;
};

/**
 * 帖子分享页 SEO：依赖可访问的站点根 URL（生产请配置 NEXT_PUBLIC_SITE_URL）。
 */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { postId } = await params;
  const id = postId?.trim() ?? "";
  if (!id) {
    return { title: "帖子" };
  }
  const origin = getSiteUrl();
  if (!origin) {
    return { title: "帖子" };
  }
  try {
    const res = await fetch(`${origin}/api/posts/${encodeURIComponent(id)}`, {
      next: { revalidate: 120 },
    });
    const json = (await res.json()) as { code?: string; data?: { title?: string; content?: string } };
    if (json?.code === "OK" && json.data?.title) {
      const raw = json.data.content?.replace(/\s+/g, " ").trim() ?? "";
      return {
        title: json.data.title,
        description: raw.length ? raw.slice(0, 160) : undefined,
      };
    }
  } catch {
    /* 元数据失败时退回默认标题 */
  }
  return { title: "帖子" };
}

function PostPageFallback() {
  return (
    <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 py-24 text-slate-400">
      <Loader2 className="size-6 animate-spin text-amber-400/80" />
      加载中…
    </div>
  );
}

/**
 * 单帖分享页（可收藏 URL）。
 */
export default async function ForumPostPage({ params }: PageProps) {
  const { postId } = await params;
  return (
    <Suspense fallback={<PostPageFallback />}>
      <ForumPostStandalone postId={postId?.trim() ?? ""} />
    </Suspense>
  );
}
