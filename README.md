# 🔭 Hot-Monitoring — AI 热点监控系统

多信息源自动爬取 + OpenRouter AI 分析 + 实时通知的轻量级热点监控工具。

## 快速开始H

### 1. 配置环境变量

```bash
cd backend
cp .env.example .env
# 编辑 .env，填入你的 OPENROUTER_API_KEY
```

### 2. 安装依赖

```bash
# 后端
cd backend
npm install

# 前端
cd ../frontend
npm install
```

### 3. 启动开发服务

```bash
# 终端 1 - 启动后端
cd backend
npm run dev

# 终端 2 - 启动前端
cd frontend
npm run dev
```

### 4. 打开浏览器

访问 `http://localhost:5173`

## 项目结构

```
Hot-Monitoring/
├── frontend/          # React + Vite + TailwindCSS
├── backend/           # Express + SQLite + node-cron
├── docs/              # 需求 & 设计文档
├── skills/            # Agent Skills
└── README.md
```

## 功能特性

- 🔍 多源并行爬取（Google News, HN, Reddit, GitHub, ArXiv, Dev.to）
- 🤖 OpenRouter AI 自动分析真实性与相关性
- 🔔 浏览器通知 + SSE 实时推送
- 🌓 暗夜/白天模式切换
- 📊 可视化仪表盘
