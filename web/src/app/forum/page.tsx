import { Suspense } from "react";
import { ForumWorkbench } from "@/components/forum-workbench";

export const metadata = {
  title: "社区讨论",
  description: "注册、登录、发帖与评论",
};

/**
 * 论坛社区工作台页面。
 */
export default function ForumPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">加载社区…</div>}>
      <ForumWorkbench />
    </Suspense>
  );
}
