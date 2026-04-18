"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

/**
 * 全局错误边界：生产环境也给出可恢复操作，避免白屏。
 */
export default function GlobalError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center gap-6 px-4 py-20 text-center">
      <AlertTriangle className="size-12 text-amber-400/80" aria-hidden />
      <div>
        <h1 className="text-xl font-semibold text-white">页面出错了</h1>
        <p className="mt-2 text-sm text-slate-400">
          请稍后重试。若持续出现，可检查网络或服务状态。
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={() => reset()}>
          重试
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: "secondary" }))}>
          回首页
        </Link>
      </div>
    </div>
  );
}
