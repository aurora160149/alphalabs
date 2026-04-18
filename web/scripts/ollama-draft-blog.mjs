import { writeFileSync } from "node:fs";
import process from "node:process";

/** 与 forum 种子脚本一致：本地 Ollama 服务根地址与模型名。 */
const OLLAMA_HOST = process.env.OLLAMA_HOST?.trim()?.replace(/\/$/, "");
const OLLAMA_MODEL = process.env.OLLAMA_MODEL?.trim() || "qwen3:8b";

/**
 * 解析命令行参数。
 */
function parseArgs() {
  const args = process.argv.slice(2);
  let title = process.env.BLOG_TITLE?.trim() ?? "";
  let outline = process.env.BLOG_OUTLINE?.trim() ?? "";
  let outPath = process.env.BLOG_OUT_FILE?.trim() ?? "";

  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--title" && args[i + 1]) {
      title = args[i + 1].trim();
      i += 1;
    } else if (args[i] === "--outline" && args[i + 1]) {
      outline = args[i + 1].trim();
      i += 1;
    } else if (args[i] === "--out" && args[i + 1]) {
      outPath = args[i + 1].trim();
      i += 1;
    }
  }

  return { title, outline, outPath };
}

/**
 * 调用 Ollama 生成专栏 Markdown 草稿。
 */
async function main() {
  const { title, outline, outPath } = parseArgs();

  if (!title.length) {
    console.error("请提供标题：--title \"...\" 或环境变量 BLOG_TITLE");
    process.exit(1);
  }

  if (!OLLAMA_HOST?.length) {
    console.error("请设置 OLLAMA_HOST（例如 http://127.0.0.1:11434）");
    process.exit(1);
  }

  const prompt = `你是技术专栏作者。根据下列标题与纲要写一篇中文 Markdown 博文：使用 ## 作为章节标题（不要用单个 #），必要时使用列表与简短代码块，语气专业克制。\n标题：${title}\n纲要：${outline.length ? outline : "请自拟与标题相关的 3～5 个小节。"}\n\n直接输出 Markdown 正文，不要开场白或结束语。`;

  const response = await fetch(`${OLLAMA_HOST}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
    }),
  });

  if (!response.ok) {
    console.error(`Ollama 请求失败：HTTP ${response.status}`);
    process.exit(1);
  }

  const data = await response.json();
  const md = typeof data.response === "string" ? data.response.trim() : "";

  if (!md.length) {
    console.error("模型未返回正文");
    process.exit(1);
  }

  if (outPath.length) {
    writeFileSync(outPath, md, "utf8");
    console.error(`已写入 ${outPath}`);
  } else {
    process.stdout.write(`${md}\n`);
  }
}

await main();
