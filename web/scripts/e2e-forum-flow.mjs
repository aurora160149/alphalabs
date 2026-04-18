/**
 * 论坛接口端到端自检：需已启动 Next（默认 http://127.0.0.1:3000）、配置 DATABASE_URL 并迁移。
 *
 * 用法：
 *   终端1: npm run dev
 *   终端2: npm run forum:e2e
 *
 * 可选环境变量：E2E_BASE_URL（默认 http://127.0.0.1:3000）
 */

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");

/**
 * @param {string} path
 * @param {{ method?: string; token?: string; json?: unknown }} [opts]
 */
async function req(path, opts = {}) {
  const headers = {};
  if (opts.token) {
    headers.Authorization = `Bearer ${opts.token}`;
  }
  let body;
  if (opts.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.json);
  }
  const r = await fetch(`${BASE}${path}`, {
    method: opts.method || "GET",
    headers,
    body,
  });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { ok: r.ok, status: r.status, json, text };
}

async function main() {
  console.log("[e2e] BASE =", BASE);

  let r = await req("/api/forum/categories");
  if (r.json?.code !== "OK" || !r.json?.data?.list?.length) {
    throw new Error(`分类接口失败: ${r.text?.slice(0, 200)}`);
  }
  const cats = r.json.data.list;
  console.log("[e2e] 专栏数:", cats.length);

  const suffix = Date.now();
  const email = `e2e_${suffix}@test.local`;
  const username = `e2e_${suffix}`;
  const password = "password12345";

  r = await req("/api/auth/register", { method: "POST", json: { email, username, password } });
  if (r.json?.code !== "OK") {
    throw new Error(`注册失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 注册 OK");

  r = await req("/api/auth/login", { method: "POST", json: { account: email, password } });
  if (r.json?.code !== "OK" || !r.json?.data?.token) {
    throw new Error(`登录失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  const token = r.json.data.token;
  console.log("[e2e] 登录 OK");

  r = await req("/api/posts?page=1&pageSize=5");
  if (r.json?.code !== "OK") {
    throw new Error(`帖子列表: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 帖子列表 OK, total=", r.json.data?.total);

  const catId = cats[0].id;
  r = await req("/api/posts", {
    method: "POST",
    token,
    json: {
      title: `E2E 帖子 ${suffix}`,
      content: "端到端测试正文（Markdown 亦可），长度满足发帖校验。",
      categoryId: catId,
    },
  });
  if (r.json?.code !== "OK" || !r.json?.data?.id) {
    throw new Error(`发帖失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  const postId = r.json.data.id;
  console.log("[e2e] 发帖 OK id=", postId);

  r = await req(`/api/posts/${encodeURIComponent(postId)}`, { token });
  if (r.json?.code !== "OK") {
    throw new Error(`帖子详情: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 详情 OK");

  r = await req(`/api/posts/${encodeURIComponent(postId)}/comments`, {
    method: "POST",
    token,
    json: { content: "E2E 评论一条。" },
  });
  if (r.json?.code !== "OK") {
    throw new Error(`评论失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 评论 OK");

  r = await req(`/api/posts/${encodeURIComponent(postId)}/like`, { method: "POST", token });
  if (r.json?.code !== "OK") {
    throw new Error(`点赞失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 点赞 OK likeCount=", r.json.data?.likeCount);

  r = await req(`/api/posts/${encodeURIComponent(postId)}/bookmark`, { method: "POST", token });
  if (r.json?.code !== "OK") {
    throw new Error(`收藏失败: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 收藏 OK");

  r = await req("/api/me/posts?page=1&pageSize=20", { token });
  if (r.json?.code !== "OK") {
    throw new Error(`我的帖子: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 我的帖子 OK count=", r.json.data?.list?.length);

  r = await req("/api/me/comments?page=1&pageSize=20", { token });
  if (r.json?.code !== "OK") {
    throw new Error(`我的评论: ${r.json?.message || r.text?.slice(0, 200)}`);
  }
  console.log("[e2e] 我的评论 OK");

  console.log("\n[e2e] 全流程通过：分类 → 注册/登录 → 列表 → 发帖 → 详情 → 评论 → 赞/藏 → 我的");
}

main().catch((err) => {
  console.error("[e2e] 失败:", err?.message || err);
  process.exit(1);
});
