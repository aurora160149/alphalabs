/**
 * 社区论坛：前后端共用的数据结构（与接口返回对齐）。
 */

export type ForumRole = "USER" | "ADMIN";

export type ForumUser = {
  id: string;
  email: string;
  username: string;
  role: ForumRole;
};

export type ForumAuthData = {
  token: string;
  user: ForumUser;
};

export type ForumCategoryBrief = {
  id: string;
  slug: string;
  name: string;
};

export type ForumCategoryRow = ForumCategoryBrief & {
  sortOrder: number;
  /** posts：用户发帖数；corpus：该专栏绑定的全文库条数（见 column-categories.json corpusKey） */
  _count?: { posts: number; corpus?: number };
};

/** 帖子/评论作者（接口可能只返回 username；username 异常时前端用 email 展示） */
export type ForumAuthorBrief = {
  id: string;
  username?: string | null;
  email?: string | null;
};

export type ForumPostItem = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  status?: string;
  isPinned?: boolean;
  sourceUrl?: string | null;
  /** 来自 CorpusArticle 的虚拟帖（接口 id 以 corpus: 开头） */
  kind?: "post" | "corpus";
  /** 文库阅读器地址（仅 kind===corpus 时有值） */
  corpusReaderHref?: string | null;
  author?: ForumAuthorBrief;
  category?: ForumCategoryBrief | null;
  _count?: {
    comments: number;
    likes?: number;
    bookmarks?: number;
    downvotes?: number;
  };
  /** 详情接口会返回；列表可从 _count 读取 */
  likeCount?: number;
  bookmarkCount?: number;
  downvoteCount?: number;
  liked?: boolean;
  bookmarked?: boolean;
  downvoted?: boolean;
};

export type ForumCommentItem = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  author?: ForumAuthorBrief;
  post?: {
    id: string;
    title: string;
  };
};

export type ApiEnvelope<T> = {
  code: string;
  data?: T;
  message?: string;
};

/** 列表数据源：全部合并 / 仅用户帖 / 仅全文库（后两者支持数据库级分页）。 */
export type ForumFeedSource = "all" | "forum" | "corpus";

/**
 * 解析地址栏或接口 ?source=。
 */
export function parseForumFeedSource(raw: string | null | undefined): ForumFeedSource {
  const s = raw?.trim().toLowerCase();
  if (s === "forum" || s === "corpus") {
    return s;
  }
  return "all";
}

/**
 * GET /api/posts：total 为当前 source 下库内条数；feedMergeCapped 仅在 source=all 时可能为 true。
 */
export type ForumFeedMeta = {
  source: ForumFeedSource;
  postTotal: number;
  corpusTotal: number;
  postsInMerge: number;
  corpusInMerge: number;
  feedMergeCapped: boolean;
};

export type ForumPostsPageData = {
  list: ForumPostItem[];
  page: number;
  pageSize: number;
  total: number;
  feedMeta: ForumFeedMeta;
};

/** 弹窗内互斥：登录或注册。 */
export type ForumAuthPanel = "login" | "register";

/**
 * 侧栏/统计：帖子 + 全文库条数。
 */
export function categoryThreadTotal(cat: Pick<ForumCategoryRow, "_count">): number {
  const p = cat._count?.posts ?? 0;
  const c = cat._count?.corpus ?? 0;
  return p + c;
}

/**
 * 是否为全文库虚拟帖（列表/详情接口与本地展示共用）。
 */
export function isCorpusForumPost(post: Pick<ForumPostItem, "id" | "kind">): boolean {
  return post.kind === "corpus" || post.id.startsWith("corpus:");
}

/**
 * 格式化时间展示。
 */
export function formatForumDate(value?: string): string {
  if (!value?.length) {
    return "-";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN");
}

/**
 * 帖子/评论作者展示名：username 为空、字面量 "null" 或与邮箱错误拼接时回退 email。
 */
export function forumDisplayName(author?: ForumAuthorBrief | null, empty = "—"): string {
  if (!author?.id) {
    return empty;
  }
  let u = author.username?.trim() ?? "";
  if (/^null.+@/.test(u)) {
    u = u.slice(4).trim();
  }
  if (u.length && u.toLowerCase() !== "null") {
    return u;
  }
  const e = author.email?.trim() ?? "";
  if (e.length) {
    return e;
  }
  return empty;
}

/**
 * 列表摘要：单行压缩 + 省略。
 */
export function forumPostExcerpt(content: string, max = 140): string {
  const t = content?.replace(/\s+/g, " ").trim() ?? "";
  if (t.length <= max) {
    return t;
  }
  return `${t.slice(0, max)}…`;
}
