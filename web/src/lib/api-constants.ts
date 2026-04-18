export enum ApiCode {
  OK = "OK",
  BAD_REQUEST = "BAD_REQUEST",
  CONFLICT = "CONFLICT",
  NOT_FOUND = "NOT_FOUND",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

export const ERROR_MESSAGE = {
  INVALID_PAYLOAD: "请求参数不合法",
  USER_EXISTS: "用户名或邮箱已存在",
  INVALID_CREDENTIALS: "账号或密码错误",
  UNAUTHORIZED: "登录状态无效，请重新登录",
  FORBIDDEN: "无权限执行该操作",
  TOKEN_SECRET_MISSING: "鉴权配置缺失",
  USER_NOT_FOUND: "用户不存在",
  AUTHOR_NOT_FOUND: "作者不存在",
  POST_NOT_FOUND: "帖子不存在",
  /** 全文库正文不支持点赞、踩（支持收藏与评论） */
  CORPUS_NO_VOTE: "全文库正文不支持点赞或踩",
  POST_CATEGORY_REQUIRED: "请选择专栏：发帖须归属与「专栏」相同的六个主题之一",
  COMMENT_NOT_FOUND: "评论不存在",
  SERVER_ERROR: "服务异常，请稍后重试",
} as const;

export const VALIDATION_LIMIT = {
  USERNAME_MIN: 2,
  USERNAME_MAX: 32,
  PASSWORD_MIN: 8,
  PAGE_MIN: 1,
  PAGE_MAX: 100,
  PAGE_SIZE_MIN: 1,
  PAGE_SIZE_MAX: 50,
  POST_TITLE_MAX: 120,
  POST_CONTENT_MIN: 1,
  /** 列表/合并流接口中 content 预览最大字符数（减轻 JSON 体积） */
  LIST_CONTENT_PREVIEW_CHARS: 400,
  COMMENT_CONTENT_MIN: 1,
  COMMENT_CONTENT_MAX: 2000,
} as const;
