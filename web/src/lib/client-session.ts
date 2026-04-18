export type UserRole = "USER" | "ADMIN";

export type SessionUser = {
  id: string;
  email: string;
  username: string;
  role: UserRole;
};

export type SessionData = {
  token: string;
  user: SessionUser | null;
};

export type ApiResponse<T> = {
  code: string;
  data?: T;
  message?: string;
};

const TOKEN_KEY = "stock_forum_token";
const USER_KEY = "stock_forum_user";
/** 上次进入社区页的时间（ISO），用于顶栏「新互动」红点与 /api/me/activity-since */
const FORUM_LAST_SEEN_KEY = "stock_forum_last_seen";
const AUTH_PREFIX = "Bearer ";

/**
 * 读取本地保存的会话信息。
 */
export function getSessionFromStorage(): SessionData {
  if (typeof window === "undefined") {
    return { token: "", user: null };
  }

  const token = window.localStorage.getItem(TOKEN_KEY) ?? "";
  const rawUser = window.localStorage.getItem(USER_KEY) ?? "";

  if (!rawUser?.length) {
    return { token, user: null };
  }

  try {
    const parsedUser = JSON.parse(rawUser) as SessionUser;
    if (!parsedUser?.id) {
      return { token, user: null };
    }

    return { token, user: parsedUser };
  } catch {
    return { token, user: null };
  }
}

/**
 * 保存会话信息到本地存储。
 */
export function saveSessionToStorage(token: string, user: SessionUser): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent("forum-session-changed"));
}

/**
 * 清空本地会话信息。
 */
export function clearSessionStorage(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new CustomEvent("forum-session-changed"));
}

/**
 * 读取上次进入社区的时间戳（无则视为最早，便于首次展示未读互动）。
 */
export function getForumLastSeenIso(): string {
  if (typeof window === "undefined") {
    return "1970-01-01T00:00:00.000Z";
  }
  return window.localStorage.getItem(FORUM_LAST_SEEN_KEY) ?? "1970-01-01T00:00:00.000Z";
}

/**
 * 记录用户已进入社区（帖子列表或独立帖页），并通知顶栏刷新红点状态。
 */
export function touchForumLastSeen(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(FORUM_LAST_SEEN_KEY, new Date().toISOString());
  window.dispatchEvent(new CustomEvent("forum-activity-updated"));
}

/**
 * 根据 token 生成鉴权请求头。
 */
export function createAuthHeaders(token: string): HeadersInit {
  return token?.length ? { Authorization: `${AUTH_PREFIX}${token}` } : {};
}

/**
 * 统一执行 JSON 请求并解析接口响应。
 */
export async function requestJson<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  const response = await fetch(url, init);
  return (await response.json()) as ApiResponse<T>;
}
