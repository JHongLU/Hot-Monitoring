# Mot-Monitoring 技术设计方案

> 文档版本：v1.0  
> 更新日期：2026-06-19

---

## 一、架构总览

```
Mot-Monitoring/
├── docs/
│   ├── requirements.md          # 需求文档
│   └── design.md                # 本设计文档
├── frontend/                    # React 18 + Vite + TypeScript
│   ├── src/
│   │   ├── components/          # UI 组件
│   │   │   ├── Layout.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── KeywordMonitor.tsx
│   │   │   ├── HotTopics.tsx
│   │   │   ├── NotificationCenter.tsx
│   │   │   ├── Settings.tsx
│   │   │   └── ThemeToggle.tsx
│   │   ├── hooks/               # 自定义 Hooks
│   │   ├── services/            # API 调用层
│   │   ├── store/               # 状态管理 (zustand)
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── tailwind.config.js
├── backend/                     # Node.js + Express + TypeScript
│   ├── src/
│   │   ├── routes/              # API 路由
│   │   ├── services/            # 核心业务逻辑
│   │   │   ├── monitor.service.ts
│   │   │   ├── ai.service.ts
│   │   │   ├── crawler.service.ts
│   │   │   ├── notification.service.ts
│   │   │   └── scheduler.service.ts
│   │   ├── db/                  # SQLite
│   │   │   ├── database.ts
│   │   │   └── migrations.ts
│   │   ├── types/               # 类型定义
│   │   └── index.ts             # 入口
│   └── package.json
├── skills/                      # Agent Skills
│   └── mot-monitor/
│       └── SKILL.md
└── README.md
```

---

## 二、技术栈

| 层级        | 技术           | 版本 | 用途        |
| ----------- | -------------- | ---- | ----------- |
| 前端框架    | React          | 18.x | UI 构建     |
| 构建工具    | Vite           | 5.x  | 开发/打包   |
| 前端语言    | TypeScript     | 5.x  | 类型安全    |
| 样式方案    | TailwindCSS    | 3.x  | 原子化 CSS  |
| 状态管理    | Zustand        | 4.x  | 轻量状态    |
| 后端框架    | Express        | 4.x  | HTTP 服务   |
| 数据库      | better-sqlite3 | 11.x | 本地 SQLite |
| AI 服务     | OpenRouter     | —    | LLM 分析    |
| HTML 解析   | cheerio        | 1.x  | 网页爬取    |
| RSS 解析    | rss-parser     | 3.x  | RSS 订阅    |
| 定时任务    | node-cron      | 3.x  | 调度        |
| 实时推送    | SSE            | 原生 | 服务端推送  |
| HTTP 客户端 | axios          | 1.x  | 爬虫请求    |

---

## 三、核心数据流

```mermaid
flowchart TB
    A[用户输入关键词] --> B[(SQLite)]
    B --> C[node-cron 每 N 分钟触发]

    C --> D{多源并行爬取}
    D --> D1[Google News RSS]
    D --> D2[Hacker News API]
    D --> D3[Reddit RSS]
    D --> D4[GitHub Trending]
    D --> D5[ArXiv RSS]
    D --> D6[Dev.to RSS]

    D1 & D2 & D3 & D4 & D5 & D6 --> E[去重 & 合并]
    E --> F[OpenRouter AI 分析]

    F --> G{真实性 + 相关性判断}
    G -->|真热点 ✅| H[(存入 discoveries 表)]
    G -->|假冒/无关 ❌| I[丢弃]

    H --> J[SSE 推送]
    J --> K[浏览器 Notification]
    J --> L[Web UI 实时更新]
```

---

## 四、信息源设计

| #   | 信息源          | 获取方式     | URL                                                        | 频率控制 |
| --- | --------------- | ------------ | ---------------------------------------------------------- | -------- |
| 1   | Google News     | RSS          | `https://news.google.com/rss/search?q={keyword}`           | 30s      |
| 2   | Hacker News     | Firebase API | `https://hacker-news.firebaseio.com/v0/`                   | 10s      |
| 3   | Reddit          | RSS          | `https://www.reddit.com/search/.rss?q={keyword}`           | 30s      |
| 4   | GitHub Trending | HTML 解析    | `https://github.com/trending`                              | 60s      |
| 5   | ArXiv           | RSS          | `http://export.arxiv.org/api/query?search_query={keyword}` | 30s      |
| 6   | Dev.to          | RSS          | `https://dev.to/search/feed_content?q={keyword}`           | 30s      |

**爬虫策略：**

- 请求池队列，最大并发 3，源间间隔 5s
- User-Agent 模拟真实浏览器
- 每轮整体间隔 ≥ 30s
- 失败重试 2 次，指数退避

---

## 五、数据库设计

### keywords 表

| 字段       | 类型              | 说明               |
| ---------- | ----------------- | ------------------ |
| id         | INTEGER PK        | 主键               |
| keyword    | TEXT NOT NULL     | 关键词             |
| category   | TEXT              | 分类（如"AI编程"） |
| enabled    | INTEGER DEFAULT 1 | 是否启用           |
| created_at | DATETIME          | 创建时间           |

### discoveries 表

| 字段            | 类型       | 说明           |
| --------------- | ---------- | -------------- |
| id              | INTEGER PK | 主键           |
| keyword_id      | INTEGER FK | 关联关键词     |
| title           | TEXT       | 标题           |
| url             | TEXT       | 链接           |
| source          | TEXT       | 来源           |
| summary         | TEXT       | AI 生成的摘要  |
| relevance_score | REAL       | AI 相关性评分  |
| is_fake         | INTEGER    | 是否判定为假冒 |
| published_at    | DATETIME   | 发布时间       |
| discovered_at   | DATETIME   | 发现时间       |

---

## 六、API 路由设计

| 方法   | 路径                     | 说明                     |
| ------ | ------------------------ | ------------------------ |
| GET    | `/api/keywords`          | 获取所有关键词           |
| POST   | `/api/keywords`          | 添加关键词               |
| DELETE | `/api/keywords/:id`      | 删除关键词               |
| PUT    | `/api/keywords/:id`      | 更新关键词               |
| GET    | `/api/discoveries`       | 获取发现列表（支持分页） |
| GET    | `/api/discoveries/stats` | 统计数据                 |
| POST   | `/api/monitor/trigger`   | 手动触发一次监控         |
| GET    | `/api/events`            | SSE 事件流               |
| GET    | `/api/settings`          | 获取设置                 |
| PUT    | `/api/settings`          | 更新设置                 |

---

## 七、AI Prompt 设计（OpenRouter）

### 热点真实性判断 Prompt

```
你是一个信息真实性分析专家。请分析以下内容是否是关于"{keyword}"的真实热点新闻。

判断标准：
1. 内容是否真正与关键词相关（非标题党）
2. 是否为实质性更新/事件（非营销软文）
3. 来源是否可信
4. 是否有时效性（近期发布）

请以 JSON 格式返回：
{
  "is_relevant": true/false,
  "is_fake": true/false,
  "relevance_score": 0-100,
  "summary": "一句话中文摘要",
  "reason": "判断理由"
}
```

---

## 八、UI 设计风格

### 暗夜模式（默认）

- 背景：深蓝黑 `#0a0e1a`
- 卡片：半透明玻璃态 `rgba(255,255,255,0.05)` + `backdrop-blur`
- 边框：霓虹渐变 `cyan → purple`
- 文字：浅灰 `#e0e0e0`
- 强调色：青 `#00f0ff`、紫 `#a855f7`
- 粒子背景动画

### 白天模式

- 背景：暖白 `#fafafa`
- 卡片：纯白 + 微阴影
- 文字：深灰 `#1a1a2e`
- 强调色：蓝 `#3b82f6`

### 布局

- 左侧导航栏（可折叠）
- 右侧内容区
- 顶部状态栏
- 底部实时日志流

---

## 九、关键 API 参考（来源：Context7 最新文档）

### 9.1 better-sqlite3 (v12.x)

```typescript
import Database from "better-sqlite3";
const db = new Database("mot-monitor.db");
db.pragma("journal_mode = WAL");

// 建表
db.exec(`
  CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    category TEXT,
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// 插入
const insertStmt = db.prepare(
  "INSERT INTO keywords (keyword, category) VALUES (?, ?)",
);
insertStmt.run("GPT-5", "AI大模型");

// 查询
const rows = db.prepare("SELECT * FROM keywords WHERE enabled = 1").all();
```

### 9.2 cheerio (v1.x)

```typescript
import * as cheerio from "cheerio";
import axios from "axios";

const { data: html } = await axios.get("https://github.com/trending", {
  headers: { "User-Agent": "Mozilla/5.0..." },
});
const $ = cheerio.load(html);

// 提取文本
const title = $("h2.title").text();

// 批量提取
const repos = $("article.Box-row")
  .map((_, el) => ({
    name: $(el).find("h2").text().trim(),
    url: "https://github.com" + $(el).find("h2 a").attr("href"),
  }))
  .get();
```

### 9.3 rss-parser (v3.x)

```typescript
import Parser from "rss-parser";
const parser = new Parser({
  timeout: 10000,
  headers: { "User-Agent": "MotMonitor/1.0" },
  maxRedirects: 3,
});

const feed = await parser.parseURL("https://news.google.com/rss/search?q=AI");
feed.items.forEach((item) => {
  console.log(item.title, item.link, item.pubDate, item.contentSnippet);
});
```

### 9.4 node-cron (v3.x)

```typescript
import cron from "node-cron";

// 每 5 分钟执行一次
const task = cron.schedule(
  "*/5 * * * *",
  async () => {
    console.log("Running monitor task...");
  },
  {
    name: "monitor-task",
    noOverlap: true, // 防止重叠执行
    timezone: "Asia/Shanghai",
  },
);

// 验证 cron 表达式
cron.validate("*/5 * * * *"); // true
task.stop(); // 停止
```

### 9.5 OpenRouter API

```typescript
import axios from "axios";

const response = await axios.post(
  "https://openrouter.ai/api/v1/chat/completions",
  {
    model: "openai/gpt-4o",
    messages: [
      { role: "system", content: "You analyze content authenticity." },
      { role: "user", content: `Analyze this: ${content}` },
    ],
    response_format: { type: "json_object" },
    temperature: 0.1,
  },
  {
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
    },
  },
);

const result = JSON.parse(response.data.choices[0].message.content);
```

### 9.6 Zustand (v5.x)

```typescript
import { create } from "zustand";

interface AppState {
  theme: "dark" | "light";
  keywords: Keyword[];
  toggleTheme: () => void;
  setKeywords: (keywords: Keyword[]) => void;
}

const useAppStore = create<AppState>((set) => ({
  theme: "dark",
  keywords: [],
  toggleTheme: () =>
    set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
  setKeywords: (keywords) => set({ keywords }),
}));
```

### 9.7 Express (v5.x)

```typescript
import express from "express";
const app = express();

app.use(express.json());

// SSE 端点
app.get("/api/events", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  // 推送事件: res.write(`data: ${JSON.stringify(event)}\n\n`);
});

app.listen(3001, () => console.log("Server: http://localhost:3001"));
```

---

## 十、开发步骤

| 步骤   | 内容              | 预计产出     |
| ------ | ----------------- | ------------ |
| Step 1 | 项目脚手架搭建    | 前后端可运行 |
| Step 2 | 后端核心服务      | API 可用     |
| Step 3 | 前端页面          | 可视化界面   |
| Step 4 | 前后端联调 + 通知 | 完整闭环     |
| Step 5 | Agent Skills 封装 | Skill 文件   |
| Step 6 | 测试 & 验收       | 最终交付     |
