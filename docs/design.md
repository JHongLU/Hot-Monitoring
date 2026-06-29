# Hot-Monitoring 技术设计方案

> 文档版本：v2.0
> 更新日期：2026-06-27

---

## 一、架构总览

```
Hot-Monitoring/
├── docs/
│   ├── requirements.md          # 需求文档
│   └── design.md                # 本设计文档
├── frontend/                    # React 18 + Vite 6 + TypeScript 5
│   ├── src/
│   │   ├── components/          # UI 组件
│   │   │   ├── TopNav.tsx       # 顶部导航栏（扫描/主题切换/状态灯）
│   │   │   ├── Dashboard.tsx    # 概览页 — 实时热点流卡片
│   │   │   ├── KeywordMonitor.tsx # 关键词管理（增删改+启停）
│   │   │   ├── HotTopics.tsx    # 发现页 — 全量筛选/排序/分页
│   │   │   ├── Settings.tsx     # 设置页（爬取间隔）
│   │   │   ├── NotificationCenter.tsx # SSE 实时推送
│   │   │   ├── NotificationToast.tsx  # 操作反馈提示
│   │   │   └── BackgroundGrid.tsx     # 背景网格装饰
│   │   ├── services/            # API 调用层 (api.ts)
│   │   ├── store/               # 状态管理 (zustand 5)
│   │   ├── styles/              # UUPM 设计系统 (index.css)
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   └── vite.config.ts           # 含 /api 代理到 :3001
├── backend/                     # Node.js + Express 5 + TypeScript
│   ├── src/
│   │   ├── routes/              # API 路由
│   │   │   ├── keywords.ts
│   │   │   ├── discoveries.ts   # 含 hot_score 计算 & 默认 min_score=60
│   │   │   ├── monitor.ts       # 手动触发 / 源清理 / 低分清零
│   │   │   └── settings.ts
│   │   ├── services/            # 核心业务逻辑
│   │   │   ├── ai.service.ts    # AI 分析 (OpenRouter) + 启发式保底
│   │   │   ├── crawler.service.ts # 9 源并行爬虫
│   │   │   ├── notification.service.ts # SSE 广播
│   │   │   └── scheduler.service.ts    # node-cron + Query Expansion
│   │   ├── db/                  # SQLite (sql.js — 纯 JS)
│   │   │   └── database.ts      # 含自动迁移
│   │   ├── types/               # 类型定义
│   │   │   └── index.ts
│   │   └── index.ts             # Express 入口
│   ├── data/                    # mot-monitor.db
│   ├── .env / .env.example
│   └── package.json
├── skills/                      # Agent Skills
│   └── mot-monitor/SKILL.md
└── README.md
```

---

## 二、技术栈

| 层级      | 技术           | 版本 | 用途                        |
| --------- | -------------- | ---- | --------------------------- |
| 前端框架  | React          | 18.x | UI 构建                     |
| 构建工具  | Vite           | 6.x  | 开发/打包 + API 代理        |
| 前端语言  | TypeScript     | 5.x  | 类型安全                    |
| 样式方案  | TailwindCSS    | 3.x  | 原子化 CSS + CSS 自定义属性 |
| 图标      | @iconify/react | 6.x  | Lucide 图标集               |
| 状态管理  | Zustand        | 5.x  | 轻量状态                    |
| 后端框架  | Express        | 5.x  | HTTP + SSE                  |
| 数据库    | **sql.js**     | 1.x  | 纯 JS SQLite（零原生依赖）  |
| AI 服务   | OpenRouter     | —    | DeepSeek V4 Flash           |
| HTML 解析 | cheerio        | 1.x  | 百度资讯 / GitHub           |
| RSS 解析  | rss-parser     | 3.x  | Bing News                   |
| 定时任务  | node-cron      | 3.x  | 自动爬取                    |
| 实时推送  | SSE            | 原生 | 服务端事件流                |
| HTTP      | axios          | 1.x  | 爬虫请求                    |

---

## 三、核心数据流

```mermaid
flowchart TB
    A[用户输入关键词] --> B[(SQLite: keywords)]
    B --> C[node-cron 每 N 分钟 + 手动触发]

    C --> D[Query Expansion 查询扩展]
    D --> E{9 源并行爬取}

    E --> E1[Hacker News Algolia]
    E --> E2[HN Newest]
    E --> E3[GitHub Trending]
    E --> E4[Bing News RSS]
    E --> E5[DuckDuckGo]
    E --> E6[百度资讯 HTML]
    E --> E7[掘金 API]
    E --> E8[B站 API]
    E --> E9[知乎 API]

    E1 & E2 & E3 & E4 & E5 & E6 & E7 & E8 & E9 --> F[URL 去重]
    F --> G[时效性预过滤]
    G --> H[OpenRouter AI 分析]
    H --> I{AI + 启发式合并判断}
    I -->|score >= 60| J[(存入 discoveries)]
    I -->|score < 60| K[丢弃]

    J --> L[SSE 实时推送]
    L --> M[前端卡片更新]
```

---

## 四、信息源设计

| #   | 信息源          | 获取方式                   | 状态   | 互动数据                  |
| --- | --------------- | -------------------------- | ------ | ------------------------- |
| 1   | Hacker News     | Algolia Search API         | OK     | points, comments          |
| 2   | HN Newest       | Algolia Search by Date API | OK     | points, comments          |
| 3   | GitHub Trending | HTML 解析                  | 偶超时 | —                         |
| 4   | Bing News       | RSS                        | 被屏蔽 | —                         |
| 5   | DuckDuckGo      | HTML                       | 超时   | —                         |
| 6   | 百度资讯        | HTML 解析                  | 稳定   | —                         |
| 7   | 掘金            | REST API (GET)             | OK     | digg/comment/view/collect |
| 8   | B站             | search/all/v2 API          | OK     | play/comment/like/share   |
| 9   | 知乎            | 开放平台 API               | OK     | VoteUpCount/CommentCount  |

**爬虫策略：**

- 每源 10s 超时，源间间隔 3s
- 知乎需 `ZHIHU_ACCESS_SECRET`（无则自动跳过）
- Query Expansion：多词关键词生成滑动窗口扩展查询（最多 4 个变体）
- 预过滤：新闻 30d / 社区(B站/掘金) 90d / 论文 365d / 其他 60d

---

## 五、数据库设计

### keywords 表

| 字段       | 类型              | 说明     |
| ---------- | ----------------- | -------- |
| id         | INTEGER PK        | 主键     |
| keyword    | TEXT NOT NULL     | 关键词   |
| category   | TEXT              | 分类     |
| enabled    | INTEGER DEFAULT 1 | 启用状态 |
| created_at | DATETIME          | 创建时间 |

### discoveries 表

| 字段            | 类型          | 说明                                |
| --------------- | ------------- | ----------------------------------- |
| id              | INTEGER PK    | 主键                                |
| keyword_id      | INTEGER FK    | 关联关键词                          |
| title           | TEXT NOT NULL | 标题                                |
| url             | TEXT NOT NULL | 链接                                |
| source          | TEXT NOT NULL | 来源名称                            |
| summary         | TEXT          | AI 关键词关联摘要                   |
| relevance_score | REAL          | 相关性评分 (60-100)                 |
| is_fake         | INTEGER       | 虚假标记                            |
| published_at    | DATETIME      | 原始发布时间                        |
| discovered_at   | DATETIME      | 抓取时间                            |
| content_type    | TEXT          | 类型: news/project/paper/discussion |
| ai_reason       | TEXT          | AI 分析理由 (可折叠展示)            |
| likes           | INTEGER       | 点赞数                              |
| comments        | INTEGER       | 评论数                              |
| views           | INTEGER       | 浏览数                              |
| shares          | INTEGER       | 分享/收藏数                         |

### settings 表

| 字段  | 类型    | 说明   |
| ----- | ------- | ------ |
| key   | TEXT PK | 设置键 |
| value | TEXT    | 设置值 |

---

## 六、API 路由设计

| 方法   | 路径                          | 说明                                                    |
| ------ | ----------------------------- | ------------------------------------------------------- |
| GET    | `/api/keywords`               | 获取所有关键词                                          |
| POST   | `/api/keywords`               | 添加关键词                                              |
| DELETE | `/api/keywords/:id`           | 删除关键词（级联删除发现）                              |
| PUT    | `/api/keywords/:id/toggle`    | 启停关键词                                              |
| GET    | `/api/discoveries`            | 发现列表（sort/order/page/keyword_id/min_score/source） |
| GET    | `/api/discoveries/stats`      | 统计数据（total/today/source breakdown）                |
| POST   | `/api/monitor/trigger`        | 手动触发爬虫                                            |
| DELETE | `/api/monitor/source/:source` | 按来源清理数据                                          |
| POST   | `/api/monitor/cleanup`        | 清理低分数据（?min_score=60）                           |
| GET    | `/api/events`                 | SSE 事件流                                              |
| GET    | `/api/settings`               | 获取设置                                                |
| PUT    | `/api/settings`               | 更新设置                                                |

**Hot Score 计算公式：**

```
hot_score = relevance_score * 0.4 + freshness(100-days*3.3) * 0.4 + source_weight * 0.2
```

Source weights: HN=80, HN Newest=75, 掘金/知乎=78, 百度=75, B站=72, GitHub=60

---

## 七、AI 分析设计

### 策略：OpenRouter 主分析 + 启发式保底

**模型：** `deepseek/deepseek-v4-flash`（temperature=0.1, max_tokens=300）

**System Prompt：** 注入当前日期 `YYYY-MM-DD`，要求判断关键词实质相关性。

**User Prompt 核心规则：**

- 多词关键词需内容覆盖所有关键要素，仅匹配单个泛化词不判相关
- 标题党/蹭热度 → 不相关
- 四级评分标准：90-100(核心)/60-89(重点)/30-59(提及)/0-29(无关)
- 时效性：新闻 30d / 讨论 60d / 论文 365d

**返回 JSON：**

```json
{"is_relevant": bool, "is_fake": bool, "relevance_score": 0-100,
 "type": "news|project|paper|discussion",
 "summary": "15字关键词关联点",
 "reason": "1-2句详述关联/不匹配原因"}
```

### 启发式保底（API 失败或 402 时启用）

- 渐进匹配：多词关键词需匹配 ≥ ceil(n/2) 个部分
- 分值：titleMatch 35 + snippetMatch 15 + 时间 + 来源 credibility
- 阈值：score ≥ 60 且非广告
- 合并约束：覆盖 AI 需同时满足多部分匹配 + AI 未标记 fake

### 入库门槛

`analysis.is_relevant && !analysis.is_fake && analysis.relevance_score >= 60`

---

## 八、UI 设计风格

### 设计系统（UUPM 灵感）

| 属性   | 暗夜模式（默认）             | 白天模式             |
| ------ | ---------------------------- | -------------------- |
| 背景   | `#050505`                    | `#fafafa`            |
| 卡片   | `glass` (backdrop-blur 20px) | 白底 + 微阴影        |
| 主文字 | `#f5f5f5`                    | `#171717`            |
| 次文字 | `#a3a3a3`                    | `#737373`            |
| 强调色 | `#22d3ee` (cyan)             | `#06b6d4` (cyan-600) |
| 成功   | `#4ade80`                    | `#22c55e`            |
| 警告   | `#eab308`                    | `#ca8a04`            |
| 字体   | Space Grotesk + Inter        | 同                   |
| 圆角   | 8px/12px                     | 同                   |

### 组件设计

- **导航栏：** 固定顶部，backdrop-blur 毛玻璃，左 Logo + 中标签 + 右状态灯/扫描/主题
- **概览页：** 4 统计卡片 + 实时热点流（含分数圆、标题、AI 摘要、类型徽章、互动数据、新鲜度脉冲、AI 理由折叠）
- **发现页：** 全量列表 + 排序/关键词/来源筛选 + 分页
- **扫描按钮：** 全局可用，爬虫中自动禁用

### 卡片信息层次

```
+----------+----------------------------------------+
| 分数圆   | 标题                         日期     |
|          | AI 摘要 (15字关联点)                   |
|          | [类型] [来源] [关键词] 🔥热度 🟢今天    |
+----------+----------------------------------------+
| v AI 分析  |  (eyes)1.2k (msg)128 (heart)256 ... |
| (展开后)  理由详情...                             |
+--------------------------------------------------+
```

---

## 九、环境变量

```bash
OPENROUTER_API_KEY=sk-or-v1-xxx    # OpenRouter API Key
OPENROUTER_MODEL=deepseek/deepseek-v4-flash
PORT=3001
CRAWL_INTERVAL_MINUTES=10          # 自动爬取间隔
ZHIHU_ACCESS_SECRET=               # 知乎开放平台（可选）
```

---

## 十、开发历史

| 版本 | 内容                                                                 |
| ---- | -------------------------------------------------------------------- |
| v1.0 | 项目脚手架 + 6 源爬虫 + 基础 AI 分析 + SSE                           |
| v1.5 | UUPM 设计系统 + 暗/亮主题 + 玻璃态卡片                               |
| v1.6 | 国内源扩展（百度资讯/掘金/B站）+ AI prompt 注入日期                  |
| v1.7 | 卡片增强（AI 摘要/理由/类型徽章/互动数据/新鲜度/展开全部）           |
| v1.8 | AI 过滤优化（Prompt 升级/启发式收紧 30→60/Query Expansion/低分清零） |
| v1.9 | 知乎 API 集成 + 扫描按钮迁移 TopNav + 响应式修复                     |
