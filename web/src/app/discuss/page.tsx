import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "讨论区",
  description: "社区发帖、评论、点赞与收藏",
};

/**
 * 短别名，便于口播与外链；与 /forum 为同一工作台。
 */
export default function DiscussAliasPage() {
  redirect("/forum");
}
