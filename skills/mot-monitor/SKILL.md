---
name: mot-monitor
description: AI 热点监控技能 — 多源自动爬取 + OpenRouter AI 分析 + 实时通知。用于监控指定关键词的最新动态、发现技术热点、自动甄别内容真实性。
applyTo: "**/*"
enabled: true
---

# 🔭 Mot-Monitor — AI 热点监控技能

## 概述

这是一个轻量级 AI 热点监控系统，能够从多个信息源（Hacker News、Reddit、GitHub、ArXiv、Google News、Dev.to）自动并行爬取内容，利用 OpenRouter AI 分析内容真实性与相关性，并通过 SSE 实时推送通知。

## 何时使用此技能

- 用户需要监控某个技术关键词的最新动态（如 "GPT-5", "Claude 4", "AI Agent"）
- 用户想发现特定领域的热门话题
- 用户需要自动过滤虚假/营销内容
- 用户希望将监控能力集成到其他 AI 工作流中

## 核心能力

### 1. 关键词监控

```
POST /api/keywords
{ "keyword": "GPT-5", "category": "AI大模型" }
```

### 2. 自动爬取（7 个信息源）

| 源          | 方式           | 说明          |
| ----------- | -------------- | ------------- |
| Hacker News | Algolia API    | 科技/创业热点 |
| Reddit      | RSS + JSON API | 社区讨论      |
| GitHub      | Search API     | 开源项目      |
| ArXiv       | RSS            | 学术论文      |
| HN Newest   | Algolia API    | 最新 HN 动态  |
| Dev.to      | RSS            | 开发者社区    |
| Google News | RSS            | 综合新闻      |

### 3. AI 分析

- 使用 OpenRouter API (默认 GPT-4o)
- 判断内容真实性（识别广告/软文/标题党）
- 评估相关性评分 (0-100)
- 生成中文摘要

### 4. 实时通知

- Browser Notification API
- SSE (Server-Sent Events) 实时推送
- 终端风格日志流

## API 参考

### 关键词管理

```
GET    /api/keywords          # 获取所有关键词
POST   /api/keywords          # 添加关键词
DELETE /api/keywords/:id      # 删除关键词
PUT    /api/keywords/:id      # 启用/禁用关键词
```

### 热点发现

```
GET    /api/discoveries       # 分页获取发现 (page, limit, keyword_id)
GET    /api/discoveries/stats # 统计数据
POST   /api/monitor/trigger   # 手动触发监控
```

### 实时事件

```
GET    /api/events            # SSE 事件流
```

### 系统设置

```
GET    /api/settings          # 获取设置
PUT    /api/settings          # 更新设置 ({ crawl_interval, ai_model })
```

## SSE 事件类型

| type        | data                 | 说明                           |
| ----------- | -------------------- | ------------------------------ |
| `connected` | `{ message }`        | SSE 连接成功                   |
| `discovery` | `Discovery` 对象     | 新热点发现                     |
| `log`       | `{ message, level }` | 日志消息                       |
| `status`    | `{ status }`         | 状态变更 (idle/crawling/error) |

## 环境配置

```bash
# backend/.env
OPENROUTER_API_KEY=sk-or-v1-xxx    # OpenRouter API Key（可选，无 Key 时启用启发式分析）
OPENROUTER_MODEL=openai/gpt-4o      # 使用的 AI 模型
PORT=3001                            # 后端端口
CRAWL_INTERVAL_MINUTES=10            # 爬取间隔（分钟）
```

## 快速启动

```bash
# 1. 安装依赖
cd backend && npm install
cd ../frontend && npm install

# 2. 配置 API Key（可选）
cp backend/.env.example backend/.env
# 编辑 backend/.env 填入 OPENROUTER_API_KEY

# 3. 启动
# 终端 1: 后端
cd backend && npm run dev

# 终端 2: 前端
cd frontend && npm run dev

# 4. 访问 http://localhost:5173
```

## 架构说明

```
用户输入关键词 → SQLite 存储 → node-cron 定时触发
  → 7 源并行爬取（带超时保护）
  → OpenRouter AI 分析（真实性 + 相关性）
  → 真热点存入 discoveries 表
  → SSE 推送 → 浏览器通知 + UI 更新
```

## 无 AI Key 时的行为

系统内置启发式分析作为降级方案：

- 关键词分词匹配（支持部分匹配）
- 广告词检测（过滤营销内容）
- 时效性加分（有发布时间的内容得分更高）

## 前端功能

- 🌓 暗夜/白天模式切换
- 📊 实时仪表盘
- 🎯 关键词管理（添加/删除/启用/禁用）
- 🔥 热点发现列表（按来源筛选/分页）
- ⚡ 手动触发扫描
- ⚙️ 设置页面（爬取间隔/AI 模型）
- 🎨 粒子背景动画 + 玻璃态 UI
- 📱 响应式布局

## 技术栈

| 层       | 技术                                       |
| -------- | ------------------------------------------ |
| 前端     | React 18 + Vite 6 + TailwindCSS 3          |
| 状态管理 | Zustand 5                                  |
| 后端     | Express 5 + TypeScript                     |
| 数据库   | sql.js (SQLite)                            |
| AI       | OpenRouter (GPT-4o/Claude/Gemini/DeepSeek) |
| 爬虫     | axios + cheerio + rss-parser               |
| 调度     | node-cron 3                                |
| 推送     | SSE (Server-Sent Events)                   |
