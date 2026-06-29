# 信息源说明

## 默认信息源 (6个)

### 1. Hacker News (hn)

- **方式：** Algolia Search API
- **URL：** `https://hn.algolia.com/api/v1/search`
- **覆盖：** 科技/创业/编程领域的热门讨论
- **互动数据：** points（点赞）, comments（评论数）
- **可靠性：** ⭐⭐⭐⭐⭐ 高
- **特点：** 英文为主，质量极高，社区驱动

### 2. HN Newest (hn-newest)

- **方式：** Algolia Search by Date API
- **URL：** `https://hn.algolia.com/api/v1/search_by_date`
- **覆盖：** Hacker News 最新提交
- **互动数据：** 同 Hacker News
- **可靠性：** ⭐⭐⭐⭐⭐ 高
- **特点：** 时效性最强，捕获最新动态

### 3. GitHub Trending (github)

- **方式：** HTML 解析 GitHub Trending 页面
- **URL：** `https://github.com/trending`
- **覆盖：** 当日热门开源项目
- **依赖：** cheerio（HTML 解析库）
- **可靠性：** ⭐⭐⭐ 中（偶有超时）
- **特点：** 发现新兴项目和技术趋势

### 4. 掘金 (juejin)

- **方式：** REST API
- **URL：** `https://api.juejin.cn/search_api/v1/search`
- **覆盖：** 中文开发者社区文章
- **互动数据：** digg（点赞）, comment（评论）, view（浏览）, collect（收藏）
- **可靠性：** ⭐⭐⭐⭐ 较高
- **特点：** 中文技术内容，质量较好

### 5. B站 (bilibili)

- **方式：** search/all/v2 API
- **URL：** `https://api.bilibili.com/x/web-interface/search/all/v2`
- **覆盖：** 中文视频内容
- **互动数据：** play（播放）, comment（评论）, like（点赞）, share（分享）
- **可靠性：** ⭐⭐⭐⭐ 较高
- **特点：** 视频教程、技术分享、发布会报道

### 6. 百度资讯 (baidu)

- **方式：** HTML 解析百度新闻搜索
- **URL：** `https://www.baidu.com/s?wd=关键词&tn=news&rtt=1`
- **覆盖：** 中文新闻资讯
- **依赖：** cheerio
- **可靠性：** ⭐⭐⭐ 中（HTML 结构可能变化）
- **特点：** 覆盖国内主流媒体新闻

---

## 扩展信息源（完整后端支持）

完整 Hot-Monitor 后端额外支持以下信息源：

| 源         | 方式         | 说明                       |
| ---------- | ------------ | -------------------------- |
| Bing News  | RSS          | 国际新闻（国内可能被屏蔽） |
| DuckDuckGo | HTML         | 综合搜索（超时率高）       |
| 知乎       | 开放平台 API | 需 `ZHIHU_ACCESS_SECRET`   |

---

## 信息源筛选

通过 `--sources` 参数按需筛选：

```bash
# 仅英文源
node monitor.mjs -k "GPT-5" -s hn,hn-newest,github

# 仅中文源
node monitor.mjs -k "大模型" -s juejin,bilibili,baidu

# 单一源
node monitor.mjs -k "React 19" -s hn
```

---

## 添加新信息源

要添加新的信息源，在 `monitor.mjs` 中：

1. 在 `ALL_SOURCES` 数组中添加新条目
2. 实现对应的 `crawl*()` 函数，返回 `CrawlResult[]` 数组
3. 每个结果需包含：`title`, `url`, `source`, `snippet`, `published_at`(可选), `engagement`(可选)

```javascript
// CrawlResult 格式
{
  title: "文章标题",
  url: "https://...",
  source: "来源名称",
  snippet: "内容摘要",
  published_at: "2026-06-27T10:00:00Z",  // ISO 8601 格式，可选
  engagement: { likes: 100, comments: 20 }  // 互动数据，可选
}
```
