/**
 * 用于 sitemap、OG 与服务端自抓取 API 的绝对站点根（上线请在环境变量中配置 NEXT_PUBLIC_SITE_URL）。
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "")?.trim();
  if (explicit) {
    return explicit;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  }
  return "";
}
