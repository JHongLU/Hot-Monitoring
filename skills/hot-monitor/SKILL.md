---
name: hot-monitor
description: >
  AI 热点监控技能 — 从 Hacker News、GitHub Trending、掘金、B站、百度资讯等 6 大信息源自动爬取内容，
  由调用方 AI Agent（你自己）直接分析内容真实性与相关性，输出结构化 Markdown 热点报告，无需任何外部 API Key。
  当用户提到"监控热点"、"发现趋势"、"技术动态"、"关键词追踪"、"AI领域最新消息"、
  "帮我盯着XXX的变化"、"最近XXX有什么新消息"等需求时，务必使用此技能。
  也适用于用户想要定期获取某个技术领域的最新进展、或需要自动过滤虚假/营销内容。
compatibility: "需要 Node.js >= 18 环境，无需任何外部 API Key"
---

# 🔭 Hot-Monitor — AI 热点监控技能

## 概述

这是一个**轻量独立**的 AI 热点监控技能。脚本负责爬取数据，**你（AI Agent）负责分析数据** — 用自己的智能判断内容相关性，无需依赖任何外部 AI API。

```
用户提问 → 识别关键词 → 执行脚本爬取 → 你读取原始数据 → 你分析内容 → 你输出报告
```

## 何时使用此技能

- 用户想监控某个技术关键词的最新动态（如 "GPT-5"、"Claude 4"、"AI Agent"）
- 用户想发现特定领域的热门话题或趋势
- 用户需要自动过滤标题党/广告/虚假内容
- 用户说"帮我看看最近 XXX 有什么新消息"
- 用户要求"盯着 XXX 的变化，有消息告诉我"

## 完整工作流

### 第零步：定位脚本（必须首先完成）

由于 Skill 可能安装在工作区或全局目录，执行脚本前需要先定位。**按以下优先级尝试：**

**优先级 1：全局 CLI 命令（最推荐）**

```bash
# 检查命令是否已可用
which hot-monitor

# 如果未找到，执行一次 npm link 注册全局命令
# <skill-dir> 是本 SKILL.md 所在的目录路径
npm link --prefix "<skill-dir>"

# 之后直接调用
hot-monitor -k "关键词" --raw
```

**优先级 2：直接 node 执行（兜底）**

如果 npm link 不可行，用 `node` 直接执行脚本。脚本路径 = 本 SKILL.md 所在的 `<skill-dir>/scripts/monitor.mjs`：

```bash
node "<skill-dir>/scripts/monitor.mjs" -k "关键词" --raw
```

> 💡 如何找到 `<skill-dir>`：本 SKILL.md 文件的路径即 `<skill-dir>/SKILL.md`，去掉末尾的 `/SKILL.md` 即为技能根目录。

### 第一步：执行爬取

**选项：**

| 选项            | 说明                                                       | 默认值 |
| --------------- | ---------------------------------------------------------- | ------ |
| `-k, --keyword` | 监控关键词（必填，逗号分隔多个）                           | —      |
| `-s, --sources` | 信息源筛选：hn, hn-newest, github, juejin, bilibili, baidu | 全部   |
| `-m, --max`     | 每个源最多返回条数                                         | 10     |
| `-o, --output`  | 输出到文件（默认 stdout）                                  | —      |
| `-v, --verbose` | 显示爬取日志                                               | false  |

**示例：**

```bash
# 标准用法（全局 CLI）
hot-monitor -k "GPT-5" --raw

# 或 node 直接调用
node "<skill-dir>/scripts/monitor.mjs" -k "GPT-5" --raw

# 多关键词，仅中文源
hot-monitor -k "Claude 4, Gemini 3" -s juejin,bilibili,baidu --raw

# 更多结果
hot-monitor -k "AI Agent" --raw -m 15
```

脚本输出为 JSON 格式：

```json
{
  "meta": { "keywords": ["GPT-5"], "time": "...", "sources": [...], "total": 15 },
  "results": [
    {
      "keyword": "GPT-5", "title": "GPT-5 正式发布", "url": "https://...",
      "source": "Hacker News", "snippet": "...", "published_at": "2026-06-27...",
      "engagement": { "likes": 234, "comments": 89 }
    }
  ]
}
```

### 第二步：你（AI Agent）分析内容

读取脚本输出的 JSON 后，用自己的智能对每条结果进行分析。维度：

1. **相关性判断** — 内容是否与关键词实质相关？
   - 多词关键词（如 "Claude Sonnet 4"）：必须涉及该具体事物，仅匹配泛化词不算
   - 标题党/蹭热度：标题含关键词但正文不讨论 → 不相关

2. **真实性判断** — 检查 snippet 中的广告词（促销、sponsored、推广等）

3. **评分 (0-100)**：
   - 90-100：核心讨论/评测/分析该关键词
   - 60-89：关键词是主要内容之一
   - 30-59：提及但不深入
   - 0-29：无关/蹭热度

4. **分类**：news / project / paper / discussion

5. **时效性加分**：今天 > 昨天 > 3天 > 7天 > 30天 > 更早

> 详细分析标准见 `references/ai-prompt.md`

### 第三步：输出报告

分析完成后，用以下模板输出 Markdown 报告：

```markdown
# 🔭 热点监控报告

**关键词：** {关键词}
**监控时间：** {时间}
**信息源：** {来源列表}

---

## 📊 概览

| 指标             | 数值   |
| ---------------- | ------ |
| 爬取总数         | {N} 条 |
| 高相关 (≥80分)   | {N} 条 |
| 中相关 (60-79分) | {N} 条 |
| 低相关/无关      | {N} 条 |

## 🔥 高相关热点 (≥80分)

### [{标题}]({URL})

- **来源：** {source} | **评分：** {score}
- **类型：** {news/project/paper/discussion} | **时间：** {今天/昨天/N天前}
- **摘要：** {一句话关联点}
- **互动：** 👁 {views} 💬 {comments} ❤ {likes}
- **分析：** {1-2句关联理由}

> 只列出 ≥80 分的条目

## 📋 全部发现

| 评分 | 标题             | 来源 | 时间 | 分析              |
| ---- | ---------------- | ---- | ---- | ----------------- |
| 92   | [GPT-5发布](url) | HN   | 今天 | 核心讨论GPT-5架构 |
| ...  | ...              | ...  | ...  | ...               |

## 💡 总结

{1-2句核心发现和值得关注的趋势}
```

### 重要提醒

- **始终使用 `--raw` 模式** — 你自己就是最好的分析引擎
- 对你的判断要有信心 — 你完全能区分标题党和实质内容
- 报告用中文撰写，保持简洁
- 如果用户明确要求 JSON 格式，使用原始 JSON + 你的分析字段

---

## 信息源

| 源                       | 类型        | 覆盖范围                    |
| ------------------------ | ----------- | --------------------------- |
| Hacker News (hn)         | Algolia API | 全球科技/创业热点，质量最高 |
| HN Newest (hn-newest)    | Algolia API | HN 最新动态，时效性强       |
| GitHub Trending (github) | HTML 解析   | 开源项目趋势                |
| 掘金 (juejin)            | REST API    | 中文开发者社区              |
| B站 (bilibili)           | search API  | 中文视频内容                |
| 百度资讯 (baidu)         | HTML 解析   | 中文新闻资讯                |

> 详情见 `references/sources.md`

---

## 环境要求

- Node.js >= 18
- `backend/node_modules` 中已安装 `axios` 和 `cheerio`（脚本自动加载）
- **无需任何 API Key**

---

## 技能边界

- 本技能聚焦于**即时查询**：用户提问 → 爬取 → 分析 → 报告
- 如需 Web UI、定时监控、SSE 推送、历史存储，请启动项目自带的 `backend/` + `frontend/`
- `scripts/quick-check.mjs` 可在完整后端运行时快速查询已有发现
