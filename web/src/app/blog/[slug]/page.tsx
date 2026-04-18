import { notFound, redirect } from "next/navigation";
import { ARTICLES, getArticleBySlug } from "@/lib/content/articles";

type PageProps = {
  params: Promise<{ slug: string }>;
};

/**
 * 静态预生成专栏路由，利于构建期校验 slug。
 */
export function generateStaticParams() {
  return ARTICLES.map((article) => ({ slug: article.slug }));
}

/**
 * 兼容旧链接：统一到「左目录 + 右正文」专栏阅读器。
 */
export default async function BlogArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  redirect(`/blog/column/${article.columnSlug}?s=${encodeURIComponent(slug)}`);
}
