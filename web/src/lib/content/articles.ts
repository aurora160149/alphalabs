/**
 * 站内专栏文章静态数据。配图使用 Unsplash 公开图床（仅展示用）。
 * 正文支持：段落、以「## 」开头的二级标题块、以「- 」开头的列表块（见 ArticleBody）。
 * `columnSlug` 与社区板块 slug 对齐（六个专栏）。
 */

import type { ColumnSlug } from "@/lib/content/column-categories";

export type Article = {
  slug: string;
  title: string;
  description: string;
  columnSlug: ColumnSlug;
  coverImage: string;
  readTime: string;
  publishedAt: string;
  body: string;
  furtherReading?: { label: string; href: string }[];
};

export const ARTICLES: Article[] = [
  {
    slug: "frontend-deploy-essentials",
    title: "前端部署从静态资源到容器：一条完整学习路径",
    description:
      "理解「前端交付物本质是静态资源」，再过渡到 Docker、Nginx 缓存与 CI/CD，可显著降低上线心智负担。",
    columnSlug: "engineering",
    coverImage:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80",
    readTime: "18 分钟",
    publishedAt: "2026-01-10",
    body: [
      "从「构建产物只是一堆静态文件」出发，很多部署问题会立刻变得可解：你要决定的是这些文件由谁提供、如何缓存、如何与 API 域名隔离，而不是纠结某台机器上装了什么全局 npm。",
      "## 静态托管与反向代理",
      "最简形态是把 `dist` 或 `.next/static` 交给 Nginx、Caddy 或云厂商 OSS + CDN。此时重点有三类配置：",
      "- `gzip`/`brotli` 压缩与合适的 `Cache-Control`（带 hash 的文件名可设长期缓存）",
      "- 前端路由 fallback 到 `index.html`（SPA）或由边缘函数处理（SSR/ISR）",
      "- 与后端的同源策略：开发期用 devServer proxy，线上用网关统一 TLS 与路径前缀",
      "## 容器化带来的可复制性",
      "Docker 的价值在于把「运行所需的最小环境」版本化：同一镜像在预发与生产的行为一致，排查时不用猜系统库差异。常见做法是镜像内只跑 Node 做 SSR，或只跑 `nginx` 挂载构建产物卷。",
      "注意镜像层缓存：依赖安装与构建步骤分层编写 Dockerfile，避免改一行业务代码就全量重装依赖。",
      "## CI/CD 与回滚",
      "流水线里建议显式区分：安装依赖 → 静态检查/测试 → 构建 → 发布。发布可以是推镜像、上传产物到对象存储，或触发 GitOps。无论哪种，都要保留「上一版制品」以便分钟级回滚。",
      "把部署文章写成系列：每一篇只解决一个可验证问题（例如「首屏缓存策略」「灰度路由」），读者按目录检索成本最低。",
    ].join("\n\n"),
    furtherReading: [
      {
        label: "山月：前端部署专栏（静态服务 → Docker → OSS/CI）",
        href: "https://q.shanyue.tech/deploy",
      },
    ],
  },
  {
    slug: "quant-backtest-mindset",
    title: "量化回测的第一性原理：假设、数据与过拟合",
    description: "在写任何因子代码之前，先用清晰的语言定义策略假设与失效条件，比追求复杂模型更重要。",
    columnSlug: "quant",
    coverImage:
      "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?auto=format&fit=crop&w=1600&q=80",
    readTime: "16 分钟",
    publishedAt: "2026-02-02",
    body: [
      "回测回答的不是「历史上赚了多少」，而是「在明确假设与成本下，这套规则是否自洽」。若假设含糊，回测数字再漂亮也只是噪声拟合。",
      "## 策略假设要可证伪",
      "动笔前先写清三句话：你相信的边际来自哪里（信息、执行还是结构）、在什么市场状态下会失效、失效时如何减仓或停机。",
      "- 假设应能映射到具体数据字段与交易规则，而不是「感觉大盘会涨」",
      "- 为假设指定「对照组」：去掉这条规则后曲线是否显著变差，避免把运气当 alpha",
      "## 数据切分与样本外",
      "时序数据上随机切分是常见错误。更稳妥的是滚动或扩展窗口：用过去一段训练/观察，留后一段做样本外；重复多窗看稳定性。",
      "同时把交易成本、滑点、涨跌停不可成交等约束写进仿真，否则夏普比会在实盘里「打折」。",
      "## 过拟合与社区沉淀",
      "论坛里最有价值的不一定是净值曲线，而是：假设陈述、数据口径、代码仓库入口、以及「已知失效案例」。把这三样产品化，讨论区自然会从灌水变成可检索的知识库。",
    ].join("\n\n"),
  },
  {
    slug: "llm-for-financial-nlp",
    title: "大语言模型在财经文本场景：摘要、风控与合规边界",
    description: "从信息披露、研报摘要到舆情监测，LLM 能提效，但要明确人的责任边界与提示词策略。",
    columnSlug: "ai",
    coverImage:
      "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1600&q=80",
    readTime: "17 分钟",
    publishedAt: "2026-02-18",
    body: [
      "生成式模型擅长草稿与格式转换，但不自动承担合规责任。财经场景里，默认路径应是「人审后发」：模型产出标注为草稿，关键事实必须可追溯至原始段落。",
      "## 提示词与任务拆解",
      "把需求拆成可验证子任务：实体抽取、要点列表、对照原文的引用片段。每一步单独验收，比一次要「写一篇研报」更不容易幻觉。",
      "- 强制输出「引用 span」或页码/段落编号，便于复核",
      "- 对数字、日期、公司名称做规则校验或二次检索",
      "## 产品与论坛的边界",
      "论坛帖子适合保留讨论过程与不同观点；LLM 功能适合放在工具层（侧边栏摘要、格式整理），避免把不可追溯的生成文本与社区主帖混在同一信任层级。",
      "日志与审计同样重要：记录模型版本、温度、提示词哈希与人工修改痕迹，便于事后追责与复盘。",
    ].join("\n\n"),
  },
  {
    slug: "fullstack-next-prisma",
    title: "用 Next.js + TypeScript 搭建论坛型产品：接口、鉴权与数据库",
    description: "前后端同栈语言能降低联调成本；论坛业务优先保证权限模型与内容模型清晰，再迭代体验。",
    columnSlug: "engineering",
    coverImage:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1600&q=80",
    readTime: "20 分钟",
    publishedAt: "2026-03-05",
    body: [
      "论坛的本质是「谁能在什么资源上做什么」：游客读公开帖、登录用户发帖评论、管理员处置违规。把这套关系画成矩阵，再映射到 Prisma 模型与中间件，比先堆 UI 更省返工。",
      "## 数据模型与索引",
      "帖子、评论、用户、板块（或标签）是最小集合。为列表查询加复合索引：如 `(categoryId, createdAt)`、`(isPinned, createdAt)`。外链摘要帖可用 `sourceUrl` 唯一键做幂等导入。",
      "- 点赞、收藏等互动可独立成表，避免在 Post 上堆 JSON",
      "- 软删与审核状态用枚举显式建模，便于后台筛选",
      "## 鉴权与会话",
      "小团队可用 JWT + HTTPS + 合理过期；要撤销会话则需服务端黑名单或改用短效 access + refresh。Next Route Handler 里统一校验 Bearer，客户端仅存 token 时要注意 XSS 面。",
      "## 产品与信息架构",
      "专栏承载长文与品牌；社区承载讨论与问答。路由上分离 `/blog` 与 `/forum`，SEO 与推荐策略可以分别演进，而不会互相稀释。",
    ].join("\n\n"),
  },
  {
    slug: "macro-volatility-communication",
    title: "高波动市场里，论坛内容如何建立 trust：披露、来源与措辞",
    description: "财经讨论区最容易踩雷的是暗示收益与不当荐股。用产品与规范约束表达，比事后删帖更有效。",
    columnSlug: "frontend",
    coverImage:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=80",
    readTime: "14 分钟",
    publishedAt: "2026-03-20",
    body: [
      "波动放大情绪，情绪放大措辞风险。产品侧要在显著位置提示：讨论不构成投资建议；涉及持仓与收益须附加风险说明。规则写清比依赖运营事后救火成本低得多。",
      "## 来源与时间戳",
      "鼓励引用可核验的数据源，并标注时间点。站内可提供「引用卡片」模板：标题、链接、抓取日期，减少断章取义。",
      "- 对明显煽动性词汇可做温和提示或机审辅助（注意误杀与申诉通道）",
      "- 精华帖与置顶帖宜经过人工复核，代表站点背书等级",
      "## 专栏与社区的互补",
      "热点与问答留在论坛快速迭代；方法论与复盘沉淀到专栏长文。读者从未登录浏览到注册发言的路径上，信任是逐级建立的。",
    ].join("\n\n"),
  },
  {
    slug: "browser-url-to-pixels",
    title: "从地址栏回车到首屏：浏览器与网络栈在做什么？",
    description:
      "把「输入 URL → 看见页面」拆成 DNS、TCP、TLS、HTTP 与渲染管线，便于排查白屏、慢首包与缓存问题。",
    columnSlug: "engineering",
    coverImage:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=80",
    readTime: "15 分钟",
    publishedAt: "2026-04-01",
    body: [
      "这是一道经典前端与网络面试题，也是日常排障的路线图：当用户按下回车，浏览器要先搞清楚「去哪台服务器拿资源」，再建立可靠传输，然后请求文档并解析渲染。",
      "## URL 解析与导航",
      "浏览器先判断输入是合法 URL 还是搜索关键词；若是 URL，会补全 scheme、解析 host、path 与 query。随后进入导航流程：可能复用已有连接，也可能从头握手。",
      "## DNS 与连接",
      "域名需解析为 IP（含可能的 DNS 缓存、HTTPDNS、IPv6 等细节）。得到 IP 后，HTTPS 还需 TLS 握手；HTTP/2、HTTP/3 在握手与多路复用上又有差异。",
      "- 白屏若卡在「等待 TTFB」，优先看网络与后端；卡在「内容下载」则看体积与 CDN",
      "- `502` 多指网关背后上游错误响应，`504` 多指网关等待上游超时，排障思路不同",
      "## HTTP 与缓存",
      "请求发出后，服务器返回状态行、响应头与正文。浏览器根据 `Cache-Control`、`ETag` 等决定是否复用缓存；重定向则触发新一轮导航。",
      "## 渲染管线（简述）",
      "解析 HTML 构建 DOM，解析 CSS 构建 CSSOM，合并为 render 树；布局（layout/reflow）计算几何，绘制（paint）再合成（composite）到屏幕。性能优化往往围绕减少重排重绘、拆分关键 CSS、懒加载与预加载展开。",
    ].join("\n\n"),
    furtherReading: [
      {
        label: "面试官系列：地址栏输入 URL 敲下回车后发生了什么？",
        href: "https://vue3js.cn/interview/http/after_url.html",
      },
    ],
  },
  {
    slug: "edge-vs-node-runtime",
    title: "Edge Runtime 与 Node Runtime：何时把逻辑推开到边缘？",
    description:
      "对比冷启动、依赖限制与数据就近访问，帮助在论坛、专栏这类读多写少场景里做合理的运行时选型。",
    columnSlug: "engineering",
    coverImage:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=80",
    readTime: "12 分钟",
    publishedAt: "2026-04-08",
    body: [
      "边缘运行时适合「轻校验、重缓存、靠近用户」的路径：例如鉴权前置、A/B 分流、地理围栏提示。需要完整文件系统、长连接或重型原生依赖时，仍应回落到 Node 或独立微服务。",
      "## 约束清单",
      "- 边缘 bundle 体积与 API 兼容性：避免引入仅 Node 可用的包",
      "- 机密与密钥：边缘环境更分散，密钥轮换与最小权限要更严",
      "- 数据一致性：写路径尽量收敛到中心库，边缘以读副本或缓存为主",
      "## 与社区产品的关系",
      "帖子列表、静态专栏页优先边缘缓存；发帖、点赞、评论等写操作走中心 API，避免在边缘层做复杂事务。",
    ].join("\n\n"),
  },
  {
    slug: "orderbook-microstructure-primer",
    title: "订单簿微观结构入门：价差、深度与冲击成本",
    description: "用直观语言理解买卖盘如何影响成交价，为回测里「滑点假设」提供物理图像。",
    columnSlug: "quant",
    coverImage:
      "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1600&q=80",
    readTime: "14 分钟",
    publishedAt: "2026-04-09",
    body: [
      "订单簿不是「一个价格」，而是多档挂单形成的曲面。价差反映流动性即时成本，深度决定大单吃掉多少档才会显著移动中间价。",
      "## 回测里怎么建模",
      "- 固定滑点适合教学，不适合严肃评估；至少按成交量分段或事件驱动回放",
      "- 冲击成本与参与率相关：同一订单在清淡时段与活跃时段结果可能完全不同",
      "## 论坛讨论建议",
      "分享因子时同步披露：成交假设、是否含停牌、是否含涨跌停不可成交，减少「曲线很漂亮但无法落地」的争议。",
    ].join("\n\n"),
  },
  {
    slug: "ml-factor-leakage-checklist",
    title: "机器学习因子筛选：避免标签泄露的 Checklist",
    description: "时序切分、特征可用时点与幸存者偏差，是 ML 量化里最容易「假阳性」的三类坑。",
    columnSlug: "quant",
    coverImage:
      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1600&q=80",
    readTime: "15 分钟",
    publishedAt: "2026-04-10",
    body: [
      "标签泄露的本质是：训练时用了「未来才知道的信息」。在横截面选股里，常见于财务数据发布日处理错误、或把全样本标准化后再切分。",
      "## Checklist",
      "- 每个特征注明「最早可得时间」，与标签预测窗口做硬性对齐",
      "- 验证集必须按时间滚动，禁止随机打乱日期",
      "- 退市与 ST 样本是否纳入训练集要在文档里写死，避免幸存者偏差",
      "## 社区沉淀",
      "帖子附件建议包含：数据字典、标签定义、切分示意图。比晒净值曲线更能建立长期信任。",
    ].join("\n\n"),
  },
  {
    slug: "rag-financial-statements-audit",
    title: "RAG 在财报场景：切分、引用与幻觉审计清单",
    description: "把检索增强生成当成「带引用的草稿机」，用结构化审计步骤压住胡说八道的概率。",
    columnSlug: "ai",
    coverImage:
      "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=1600&q=80",
    readTime: "16 分钟",
    publishedAt: "2026-04-11",
    body: [
      "财报 RAG 的难点不在 embedding，而在表格、附注与交叉引用。切分过粗会丢上下文，过细会切断同一脚注与正文的关系。",
      "## 实践建议",
      "- 表格尽量保留行列标题；段落与表格边界用元数据标记",
      "- 强制模型输出「引用片段 + 页码/章节」，人工只审引用不审全文",
      "- 对金额、同比环比类句子跑规则校验，与原文数字比对",
      "## 合规视角",
      "生成内容默认不可直接对外；论坛中若转载模型摘要，应标注为「机器草稿」并附原文链接。",
    ].join("\n\n"),
  },
  {
    slug: "multimodal-research-ocr",
    title: "多模态投研素材：图表 OCR 与结构化落地的注意点",
    description: "路演胶片、研报插图里的信息如何进入可检索知识库，而不变成噪声。",
    columnSlug: "ai",
    coverImage:
      "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1600&q=80",
    readTime: "13 分钟",
    publishedAt: "2026-04-12",
    body: [
      "图表 OCR 的错误会级联放大：坐标轴截断、对数刻度、双轴图都容易让模型误读趋势。入库前应保留原图与解析结果的双链。",
      "## 流程",
      "- 先分类：流程图、架构图与数据图采用不同解析策略",
      "- 结构化字段用 schema 约束，避免把说明文字当数据点",
      "- 人工抽检高频模板（如营收拆分饼图）建立黄金集",
      "## 与专栏联动",
      "长文解释方法论，论坛帖可贴「原图 + 解析快照」邀请挑错，形成纠错闭环。",
    ].join("\n\n"),
  },
  {
    slug: "liquidity-regime-sentiment",
    title: "流动性收缩期的舆情指标：读数而不是读情绪",
    description: "把社交媒体声量当成滞后噪声还是领先压力测试输入，取决于你如何定义「流动性状态」。",
    columnSlug: "frontend",
    coverImage:
      "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1600&q=80",
    readTime: "14 分钟",
    publishedAt: "2026-04-13",
    body: [
      "高波动阶段，情绪指标往往与价格同步放大，单独使用很难区分「恐慌」与「理性减仓」。更稳妥的是把舆情嵌入「状态机」：在流动性充裕与紧张两种状态下分别标定阈值。",
      "## 产品提示",
      "- 论坛热帖与搜索量可作为「注意力」代理变量，而非方向信号",
      "- 对外展示需避免暗示「跟风即可盈利」，与合规文案一致",
      "## 与策略专栏的关系",
      "市场类讨论适合解释「发生了什么」；具体怎么做，应指向策略与量化专栏的可复现假设。",
    ].join("\n\n"),
  },
  {
    slug: "allocation-risk-parity-basics",
    title: "风险平价入门：从波动贡献到简单配置骨架",
    description: "用「每类资产对组合波动的边际贡献」来理解风险平价，比死记公式更适合写进社区长帖。",
    columnSlug: "strategy",
    coverImage:
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1600&q=80",
    readTime: "17 分钟",
    publishedAt: "2026-04-14",
    body: [
      "风险平价的核心直觉是：不要让某一资产类别因为波动过大而「隐形主导」组合。实现路径可以是波动倒数加权，也可以是更精细的协方差矩阵逆。",
      "## 实务提醒",
      "- 估计协方差窗口要稳定，过短会追逐噪声，过长会反应迟钝",
      "- 杠杆与融资成本会改变「平价」的含义，回测需纳入",
      "## 社区写作建议",
      "发策略帖时同时给出：假设、参数敏感性、以及「什么宏观环境下会失效」，比单一回测曲线更有讨论价值。",
    ].join("\n\n"),
  },
  {
    slug: "rebalance-cost-tradeoff",
    title: "再平衡频率与交易成本：一个可讨论的折衷框架",
    description: "太勤快摩擦成本高，太懒惰风格漂移大；用带宽或日历规则把取舍说清楚。",
    columnSlug: "strategy",
    coverImage:
      "https://images.unsplash.com/photo-1553729459-efe14ef6055d?auto=format&fit=crop&w=1600&q=80",
    readTime: "12 分钟",
    publishedAt: "2026-04-15",
    body: [
      "再平衡不是越频繁越好。高频再平衡在震荡市可能「买高卖低」，在趋势市又可能过早降风险。常见做法是日历再平衡 + 偏离阈值触发。",
      "## 论坛可辩论点",
      "- 税费与最小交易单位对零售与机构结论不同",
      "- 是否允许「不对称带宽」：加仓与减仓阈值不同",
      "## 文档化",
      "把规则写成伪代码或表格，别人才能在你的假设上迭代，而不是吵情绪。",
    ].join("\n\n"),
  },
  {
    slug: "observability-triage",
    title: "可观测性三连：用日志、指标、追踪缩小排障半径",
    description: "论坛类应用线上问题，多半是「慢在哪一段」——三类信号各管一层。",
    columnSlug: "tools",
    coverImage:
      "https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=1600&q=80",
    readTime: "15 分钟",
    publishedAt: "2026-04-16",
    body: [
      "日志回答「发生了什么事件」，指标回答「是否异常与趋势」，分布式追踪回答「请求在链路哪一跳变慢」。三者缺一时，排障会像盲人摸象。",
      "## 落地顺序",
      "- 先为关键路径定义 RED 指标：请求率、错误率、耗时",
      "- 日志带 trace id，便于从用户投诉反查到具体 SQL 或下游超时",
      "- 采样与成本控制：全量追踪很贵，热点路径 100% 其余采样",
      "## 与工程专栏互补",
      "工程写架构，工具写「如何看见架构在运行时的真相」。",
    ].join("\n\n"),
  },
  {
    slug: "monorepo-ci-layers",
    title: "Monorepo 下的 CI：分层缓存与受影响包检测",
    description: "大仓里每次全量构建会拖垮迭代；用图分析与缓存键设计把流水线变薄。",
    columnSlug: "tools",
    coverImage:
      "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1600&q=80",
    readTime: "14 分钟",
    publishedAt: "2026-04-17",
    body: [
      "Monorepo 的价值在共享类型与原子重构，成本在 CI 若不聪明会线性膨胀。目标是：改一个包，只构建和测试其闭包依赖。",
      "## 常见手段",
      "- 锁文件与依赖图作为缓存键的一部分",
      "- 静态分析受影响包列表，跳过多余任务",
      "- 远程缓存把构建产物在团队间复用",
      "## 团队公约",
      "在论坛「工具」版发帖时，可附上 pipeline 配置片段与前后耗时对比，便于他人复制。",
    ].join("\n\n"),
  },
];

/**
 * 根据 slug 获取文章。
 */
export function getArticleBySlug(slug: string): Article | undefined {
  return ARTICLES.find((item) => item.slug === slug);
}
