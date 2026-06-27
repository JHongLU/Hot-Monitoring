import axios from "axios";
import * as cheerio from "cheerio";
import Parser from "rss-parser";
import type { CrawlResult } from "../types/index.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

const rssParser = new Parser({
  timeout: 12000,
  headers: {
    "User-Agent": UA,
    Accept: "application/rss+xml, application/xml, text/xml",
  },
  maxRedirects: 3,
});

const HTML_HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function withTimeout<T>(
  p: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const timer = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms),
  );
  return Promise.race([p, timer]);
}

export class CrawlerService {
  static async crawlAll(keyword: string): Promise<CrawlResult[]> {
    const TO = 10000; // 10s per source
    const sources = [
      {
        name: "Hacker News",
        fn: () => CrawlerService.crawlHackerNews(keyword),
      },
      {
        name: "HN Newest",
        fn: () => CrawlerService.crawlHackerNewsNewest(keyword),
      },
      {
        name: "GitHub Trending",
        fn: () => CrawlerService.crawlGitHubTrending(keyword),
      },
      { name: "Bing News", fn: () => CrawlerService.crawlBingNews(keyword) },
      { name: "DuckDuckGo", fn: () => CrawlerService.crawlDuckDuckGo(keyword) },
      { name: "百度资讯", fn: () => CrawlerService.crawlBaiduNews(keyword) },
      { name: "掘金", fn: () => CrawlerService.crawlJuejin(keyword) },
      { name: "B站", fn: () => CrawlerService.crawlBilibili(keyword) },
      { name: "知乎", fn: () => CrawlerService.crawlZhihu(keyword) },
    ];

    const results: CrawlResult[] = [];
    const seen = new Set<string>();

    for (const source of sources) {
      try {
        console.log(`[Crawler] ${source.name}...`);
        const items = await withTimeout(source.fn(), TO, source.name);
        for (const item of items) {
          const key = item.url.toLowerCase().trim();
          if (!seen.has(key)) {
            seen.add(key);
            results.push(item);
          }
        }
        console.log(`[Crawler] ${source.name}: ${items.length} items`);
      } catch (e: unknown) {
        console.warn(
          `[Crawler] ${source.name}: ${e instanceof Error ? e.message : e}`,
        );
      }
      await delay(3000);
    }

    console.log(`[Crawler] Total unique: ${results.length}`);
    return results;
  }

  // ==================== Source 1: Hacker News (Algolia Search) ====================
  private static async crawlHackerNews(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://hn.algolia.com/api/v1/search?query=${q}&tags=story&hitsPerPage=15`,
        { timeout: 8000, headers: HTML_HEADERS },
      );
      return (data.hits || []).map((h: any) => ({
        title: h.title || "",
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: "Hacker News",
        snippet: `${h.points || 0} pts | ${h.num_comments || 0} comments`,
        published_at: h.created_at || null,
        engagement: {
          likes: h.points || 0,
          comments: h.num_comments || 0,
        },
      }));
    } catch {
      return [];
    }
  }

  // ==================== Source 2: HN Newest ====================
  private static async crawlHackerNewsNewest(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://hn.algolia.com/api/v1/search_by_date?query=${q}&tags=story&hitsPerPage=15`,
        { timeout: 8000, headers: HTML_HEADERS },
      );
      return (data.hits || []).map((h: any) => ({
        title: h.title || "",
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: "HN Newest",
        snippet: `${h.points || 0} pts | ${h.num_comments || 0} comments`,
        published_at: h.created_at || null,
        engagement: {
          likes: h.points || 0,
          comments: h.num_comments || 0,
        },
      }));
    } catch {
      return [];
    }
  }

  // ==================== Source 3: GitHub Trending (HTML) ====================
  private static async crawlGitHubTrending(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const kw = keyword.toLowerCase();
    try {
      const { data: html } = await axios.get("https://github.com/trending", {
        headers: HTML_HEADERS,
        timeout: 10000,
      });
      const $ = cheerio.load(html);
      const results: CrawlResult[] = [];
      $("article.Box-row").each((_, el) => {
        const titleEl = $(el).find("h2 a");
        const title = titleEl.text().replace(/\s+/g, " ").trim();
        const desc = $(el).find("p").text().trim();
        const href = titleEl.attr("href") || "";
        if (
          title.toLowerCase().includes(kw) ||
          desc.toLowerCase().includes(kw)
        ) {
          results.push({
            title,
            url: href ? `https://github.com${href}` : "",
            source: "GitHub Trending",
            snippet: desc || `Trending repository: ${title}`,
            published_at: null,
          });
        }
      });
      return results.slice(0, 10);
    } catch {
      return [];
    }
  }

  // ==================== Source 5: Bing News (RSS) ====================
  private static async crawlBingNews(keyword: string): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    const urls = [
      `https://cn.bing.com/news/search?q=${q}&format=RSS`,
      `https://www.bing.com/news/search?q=${q}&format=RSS`,
    ];
    for (const url of urls) {
      try {
        // Fetch with axios (follows redirects), then parse as RSS
        const { data: xml } = await axios.get(url, {
          headers: {
            ...HTML_HEADERS,
            Accept: "application/rss+xml, application/xml",
          },
          timeout: 10000,
          maxRedirects: 5,
        });
        const feed = await rssParser.parseString(xml);
        const items = (feed.items || []).slice(0, 15).map((item) => ({
          title: item.title || "",
          url: item.link || "",
          source: "Bing News",
          snippet: item.contentSnippet || "",
          published_at: item.isoDate || null,
        }));
        if (items.length > 0) return items;
      } catch {
        /* try next URL */
      }
    }
    return [];
  }

  // ==================== Source 6: DuckDuckGo (HTML) ====================
  private static async crawlDuckDuckGo(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data: html } = await axios.get(
        `https://html.duckduckgo.com/html/?q=${q}+news`,
        { headers: HTML_HEADERS, timeout: 10000 },
      );
      const $ = cheerio.load(html);
      const results: CrawlResult[] = [];
      $(".result").each((_, el) => {
        const title = $(el).find(".result__title a, .result__a").text().trim();
        const snippet = $(el).find(".result__snippet").text().trim();
        const url =
          $(el).find(".result__url").text().trim() ||
          $(el).find(".result__title a, .result__a").attr("href") ||
          "";
        if (title) {
          results.push({
            title,
            url: url.startsWith("//") ? `https:${url}` : url,
            source: "DuckDuckGo",
            snippet: snippet || title,
            published_at: null,
          });
        }
      });
      return results.slice(0, 15);
    } catch {
      return [];
    }
  }

  // ==================== Source 7: 百度资讯 (HTML) ====================
  private static async crawlBaiduNews(keyword: string): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data: html } = await axios.get(
        `https://www.baidu.com/s?wd=${q}&tn=news&rtt=1`,
        { headers: HTML_HEADERS, timeout: 10000 },
      );
      const $ = cheerio.load(html);
      const results: CrawlResult[] = [];
      // Try multiple selector patterns for Baidu news results
      $(".result-op, .result, .c-container").each((_, el) => {
        const titleEl = $(el).find("h3 a, .c-title a");
        const title = titleEl.text().trim();
        const snippet = $(el)
          .find(".c-abstract, .c-summary, .c-span-last")
          .text()
          .trim();
        if (title && title.length > 5) {
          results.push({
            title,
            url: titleEl.attr("href") || "",
            source: "百度资讯",
            snippet: snippet || title,
            published_at: null,
          });
        }
      });
      return results.slice(0, 15);
    } catch {
      return [];
    }
  }

  // ==================== Source: 掘金 (API) ====================
  private static async crawlJuejin(keyword: string): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://api.juejin.cn/search_api/v1/search?query=${q}&limit=15&sort_type=0`,
        { headers: HTML_HEADERS, timeout: 10000 },
      );
      return (data?.data || []).map((item: any) => {
        const article = item?.result_model?.article_info || {};
        return {
          title: article.title || "",
          url: `https://juejin.cn/post/${item?.result_model?.article_id || ""}`,
          source: "掘金",
          snippet: article.brief_content || "",
          published_at: article.ctime
            ? new Date(parseInt(article.ctime) * 1000).toISOString()
            : null,
          engagement: {
            likes: article.digg_count || 0,
            comments: article.comment_count || 0,
            views: article.view_count || 0,
            shares: article.collect_count || 0,
          },
        };
      });
    } catch {
      return [];
    }
  }

  // ==================== Source: B站 (API) ====================
  private static async crawlBilibili(keyword: string): Promise<CrawlResult[]> {
    const q = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://api.bilibili.com/x/web-interface/search/all/v2?keyword=${q}&search_type=video`,
        {
          headers: { ...HTML_HEADERS, Referer: "https://search.bilibili.com/" },
          timeout: 10000,
        },
      );
      // B站 API 返回分组结构: [{result_type:"video", data:[...]}, ...]
      const groups: any[] = data?.data?.result || [];
      const videoGroup = groups.find((g: any) => g.result_type === "video");
      const items: any[] = videoGroup?.data || [];
      // 按发布时间降序排列，取最新的
      const sorted = items
        .filter((it: any) => it.pubdate)
        .sort((a: any, b: any) => (b.pubdate || 0) - (a.pubdate || 0));
      return sorted.slice(0, 15).map((item: any) => ({
        title: String(item.title || "").replace(/<[^>]*>/g, ""),
        url: item.arcurl || `https://www.bilibili.com/video/${item.aid || ""}`,
        source: "B站",
        snippet: String(item.description || "").slice(0, 200),
        published_at: item.pubdate
          ? new Date(item.pubdate * 1000).toISOString()
          : null,
        engagement: {
          views: item.play || 0,
          comments: item.comment || 0,
          likes: item.like || 0,
          shares: item.share || 0,
        },
      }));
    } catch {
      return [];
    }
  }

  // ==================== Source: 知乎 (API) ====================
  private static async crawlZhihu(keyword: string): Promise<CrawlResult[]> {
    const secret = process.env.ZHIHU_ACCESS_SECRET || "";
    if (!secret) return [];
    const q = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://developer.zhihu.com/api/v1/content/zhihu_search?Query=${q}&Count=10`,
        {
          headers: {
            Authorization: `Bearer ${secret}`,
            "X-Request-Timestamp": String(Math.floor(Date.now() / 1000)),
            "User-Agent": "Mot-Monitoring/1.0",
          },
          timeout: 15000,
        },
      );
      const items = data?.Data?.Items || [];
      return items.map((item: any) => ({
        title: item.Title || "",
        url: item.Url || "",
        source: "知乎",
        snippet: (item.ContentText || "").slice(0, 200),
        published_at: item.EditTime
          ? new Date(item.EditTime * 1000).toISOString()
          : null,
        engagement: {
          likes: item.VoteUpCount || 0,
          comments: item.CommentCount || 0,
        },
      }));
    } catch {
      return [];
    }
  }
}
