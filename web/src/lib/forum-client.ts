import type { ApiEnvelope } from "@/lib/forum-types";

/**
 * 请求论坛 JSON 接口并安全解析，处理网络与非 JSON 响应。
 */
export async function forumRequestJson<T>(url: string, init?: RequestInit): Promise<ApiEnvelope<T>> {
  try {
    const response = await fetch(url, init);
    const text = await response.text();

    if (!text?.length) {
      return { code: "EMPTY", message: "服务器未返回数据" };
    }

    try {
      return JSON.parse(text) as ApiEnvelope<T>;
    } catch {
      return { code: "PARSE_ERROR", message: "响应格式异常" };
    }
  } catch {
    return { code: "NETWORK_ERROR", message: "网络异常，请检查连接后重试" };
  }
}
