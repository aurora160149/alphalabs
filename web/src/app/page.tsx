import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Brain, Layers, LineChart, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ARTICLES } from "@/lib/content/articles";

export const metadata: Metadata = {
  title: "首页",
  description: "财经讨论、量化研究、人工智能与工程实践社区",
};

export default function HomePage() {
  const previewArticles = ARTICLES.slice(0, 3);

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b border-white/5">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=2400&q=85"
            alt=""
            fill
            priority
            className="object-cover opacity-40"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-950/95 to-amber-950/40" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(251,191,36,0.12),_transparent_55%)]" />
        </div>

        <div className="relative mx-auto flex max-w-6xl flex-col gap-10 px-4 py-24 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:py-28">
          <div className="max-w-2xl space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.25em] text-amber-200/90">
              <Sparkles className="size-3.5" />
              Quant · AI · Full-stack
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
              面向专业投资者的
              <span className="bg-gradient-to-r from-amber-200 to-amber-500 bg-clip-text text-transparent">
                 {" "}
                财经与科技{" "}
              </span>
              社区
            </h1>
            <p className="text-lg text-slate-300/95">
              行情观点、量化研究、人工智能实践与工程化部署同屏：社区驱动讨论，专栏沉淀方法，适合长期复利式学习。
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/forum">
                <Button size="lg" className="gap-2">
                  进入社区 <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link href="/blog">
                <Button size="lg" variant="secondary" className="gap-2">
                  浏览专栏
                </Button>
              </Link>
            </div>
            <p className="text-xs text-slate-500">
              配图来自 Unsplash；本站演示内容不构成任何投资建议。
            </p>
          </div>

          <Card className="w-full max-w-md border-white/10 bg-slate-950/40 backdrop-blur-xl lg:mb-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-slate-100">今日焦点</CardTitle>
              <CardDescription>引擎已就绪：论坛 API + JWT + PostgreSQL</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm text-slate-300">
              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3">
                <span className="text-slate-400">专栏更新</span>
                <span className="font-medium text-amber-200">{ARTICLES.length} 篇</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-4 py-3">
                <span className="text-slate-400">涵盖主题</span>
                <span className="font-medium text-emerald-200">市场 · 量化 · AI · 工程</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:px-6 lg:grid-cols-3">
        {[
          {
            icon: LineChart,
            title: "市场与策略",
            desc: "高波动环境下的讨论框架：来源、假设、风险披露与对冲思路，而不是碎片化喊单。",
          },
          {
            icon: Layers,
            title: "量化与回测",
            desc: "用可复现的工作流组织因子、数据与回测结论，把「screenshot」升级成「方法论文」。",
          },
          {
            icon: Brain,
            title: "人工智能",
            desc: "把大模型用于摘要、检索与代码辅助，同时把人放在事实核查与合规边界之内。",
          },
        ].map((item) => (
          <Card
            key={item.title}
            className="border-slate-800/80 bg-gradient-to-b from-slate-900/50 to-slate-950/40"
          >
            <CardHeader>
              <item.icon className="size-9 text-amber-400/90" />
              <CardTitle className="text-lg">{item.title}</CardTitle>
              <CardDescription className="text-slate-400">{item.desc}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>

      <section className="border-y border-white/5 bg-slate-900/30">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-white">精选专栏</h2>
              <p className="mt-2 text-slate-400">长文沉淀：部署、量化、AI 与合规沟通</p>
            </div>
            <Link href="/blog">
              <Button variant="outline" className="gap-2 border-slate-600">
                全部文章 <ArrowRight className="size-4" />
              </Button>
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {previewArticles.map((article) => (
              <Link key={article.slug} href={`/blog/${article.slug}`} className="group">
                <Card className="h-full overflow-hidden border-slate-800/80 transition hover:border-amber-500/25">
                  <div className="relative aspect-[16/10] w-full">
                    <Image
                      src={article.coverImage}
                      alt=""
                      fill
                      className="object-cover transition duration-500 group-hover:scale-[1.03]"
                      sizes="(max-width: 1024px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 to-transparent" />
                  </div>
                  <CardHeader>
                    <CardTitle className="line-clamp-2 text-lg group-hover:text-amber-200">
                      {article.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-2">{article.description}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Card className="border-amber-500/20 bg-gradient-to-r from-amber-500/10 via-slate-900/60 to-slate-950/80">
          <CardContent className="flex flex-col items-start gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-semibold text-white">准备好下一段讨论了吗？</h2>
              <p className="mt-2 max-w-xl text-slate-300">
                在论坛发布第一条帖子，或从专栏阅读「部署与工程化」路径，把学习变成可累积的资产。
              </p>
            </div>
            <Link href="/forum">
              <Button size="lg" className="gap-2">
                打开社区工作台
                <ArrowRight className="size-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
