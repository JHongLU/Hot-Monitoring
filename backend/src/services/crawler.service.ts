import axios from "axios";
import * as cheerio from "cheerio";
import Parser from "rss-parser";
import type { CrawlResult } from "../types/index.js";

const rssParser = new Parser({
  timeout: 15000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    Accept: "application/rss+xml, application/xml, text/xml",
  },
  maxRedirects: 3,
});

const HTTP_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};

// Delay helper
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Timeout wrapper
async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T> {
  const timer = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Timeout: ${label}`)), ms),
  );
  return Promise.race([promise, timer]);
}

export class CrawlerService {
  static async crawlAll(keyword: string): Promise<CrawlResult[]> {
    const SOURCE_TIMEOUT = 8000; // 8s per source max
    const sources = [
      {
        name: "Hacker News",
        fn: () => CrawlerService.crawlHackerNews(keyword),
      },
      { name: "Reddit", fn: () => CrawlerService.crawlReddit(keyword) },
      { name: "GitHub", fn: () => CrawlerService.crawlGitHub(keyword) },
      { name: "ArXiv", fn: () => CrawlerService.crawlArXiv(keyword) },
      {
        name: "HN Newest",
        fn: () => CrawlerService.crawlHackerNewsNewest(keyword),
      },
      { name: "Dev.to", fn: () => CrawlerService.crawlDevTo(keyword) },
      {
        name: "Google News",
        fn: () => CrawlerService.crawlGoogleNews(keyword),
      },
    ];

    const results: CrawlResult[] = [];
    const seen = new Set<string>();

    for (const source of sources) {
      try {
        console.log(`[Crawler] Fetching from ${source.name}...`);
        const items = await withTimeout(
          source.fn(),
          SOURCE_TIMEOUT,
          source.name,
        );
        for (const item of items) {
          const normalized = item.url.toLowerCase().trim();
          if (!seen.has(normalized)) {
            seen.add(normalized);
            results.push(item);
          }
        }
        console.log(`[Crawler] ${source.name}: ${items.length} items`);
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn(`[Crawler] ${source.name}: ${msg}`);
      }
      await delay(3000); // 3s between sources
    }

    console.log(`[Crawler] Total unique results: ${results.length}`);
    return results;
  }

  // --- Source 1: Google News RSS ---
  private static async crawlGoogleNews(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    const urls = [
      `https://news.google.com/rss/search?q=${encoded}&hl=en-US&gl=US&ceid=US:en`,
      `https://news.google.com/rss/search?q=${encoded}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`,
    ];
    for (const url of urls) {
      try {
        const feed = await rssParser.parseURL(url);
        const items = (feed.items || []).slice(0, 15).map((item) => ({
          title: item.title || "",
          url: item.link || "",
          source: "Google News",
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

  // --- Source 2: Hacker News (Algolia Search API) ---
  private static async crawlHackerNews(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://hn.algolia.com/api/v1/search?query=${encoded}&tags=story&hitsPerPage=15`,
        { timeout: 10000, headers: HTTP_HEADERS },
      );
      return (data.hits || []).slice(0, 15).map((hit: any) => ({
        title: hit.title || "",
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: "Hacker News",
        snippet: `${hit.points || 0} points | ${hit.num_comments || 0} comments`,
        published_at: hit.created_at || null,
      }));
    } catch (e: unknown) {
      console.warn(
        `[Crawler] HN Algolia failed: ${e instanceof Error ? e.message : e}`,
      );
      return [];
    }
  }

  // --- Source 3: Reddit (RSS + JSON fallback) ---
  private static async crawlReddit(keyword: string): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    // Try RSS first
    try {
      const feed = await rssParser.parseURL(
        `https://www.reddit.com/search/.rss?q=${encoded}&sort=new`,
      );
      if (feed.items?.length) {
        return feed.items.slice(0, 15).map((item) => ({
          title: item.title || "",
          url: item.link || "",
          source: "Reddit",
          snippet: item.contentSnippet || "",
          published_at: item.isoDate || null,
        }));
      }
    } catch {
      /* fall through */
    }

    // Fallback to JSON API
    try {
      const { data } = await axios.get(
        `https://www.reddit.com/search.json?q=${encoded}&sort=new&limit=15`,
        {
          headers: { ...HTTP_HEADERS, Accept: "application/json" },
          timeout: 10000,
        },
      );
      return (data?.data?.children || []).map((c: any) => ({
        title: c.data?.title || "",
        url: `https://www.reddit.com${c.data?.permalink || ""}`,
        source: "Reddit",
        snippet: c.data?.selftext?.slice(0, 200) || c.data?.title || "",
        published_at: c.data?.created_utc
          ? new Date(c.data.created_utc * 1000).toISOString()
          : null,
      }));
    } catch {
      return [];
    }
  }

  // --- Source 4: GitHub Search API ---
  private static async crawlGitHub(keyword: string): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    // Try GitHub search API
    try {
      const { data } = await axios.get(
        `https://api.github.com/search/repositories?q=${encoded}&sort=stars&order=desc&per_page=10`,
        {
          headers: {
            ...HTTP_HEADERS,
            Accept: "application/vnd.github.v3+json",
          },
          timeout: 10000,
        },
      );
      return (data.items || []).map((repo: any) => ({
        title: repo.full_name || "",
        url: repo.html_url || "",
        source: "GitHub",
        snippet:
          repo.description ||
          `${repo.stargazers_count} ⭐ | ${repo.language || ""}`,
        published_at: repo.created_at || null,
      }));
    } catch {
      /* fallback to trending HTML parse */
    }

    // Fallback: GitHub Trending
    try {
      const { data: html } = await axios.get("https://github.com/trending", {
        headers: HTTP_HEADERS,
        timeout: 15000,
      });
      const $ = cheerio.load(html);
      const keywordLower = keyword.toLowerCase();
      const results: CrawlResult[] = [];
      $("article.Box-row").each((_, el) => {
        const titleEl = $(el).find("h2 a");
        const title = titleEl.text().replace(/\s+/g, " ").trim();
        const desc = $(el).find("p").text().trim();
        const href = titleEl.attr("href") || "";
        if (
          title.toLowerCase().includes(keywordLower) ||
          desc.toLowerCase().includes(keywordLower)
        ) {
          results.push({
            title,
            url: href ? `https://github.com${href}` : "",
            source: "GitHub Trending",
            snippet: desc || title,
            published_at: null,
          });
        }
      });
      return results.slice(0, 10);
    } catch {
      return [];
    }
  }

  // --- Source 5: HN Newest (supplemental) ---
  private static async crawlHackerNewsNewest(
    keyword: string,
  ): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    try {
      const { data } = await axios.get(
        `https://hn.algolia.com/api/v1/search_by_date?query=${encoded}&tags=story&hitsPerPage=10`,
        { timeout: 10000, headers: HTTP_HEADERS },
      );
      return (data.hits || []).map((hit: any) => ({
        title: hit.title || "",
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: "HN Newest",
        snippet: `${hit.points || 0} pts | ${hit.num_comments || 0} comments`,
        published_at: hit.created_at || null,
      }));
    } catch {
      return [];
    }
  }

  // --- Source 5: ArXiv RSS ---
  private static async crawlArXiv(keyword: string): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    const url = `http://export.arxiv.org/api/query?search_query=all:${encoded}&start=0&max_results=15&sortBy=submittedDate&sortOrder=descending`;
    try {
      const feed = await rssParser.parseURL(url);
      return (feed.items || []).map((item) => ({
        title: item.title || "",
        url: item.link || "",
        source: "ArXiv",
        snippet: (item.contentSnippet || item.summary || "").slice(0, 200),
        published_at: item.isoDate || null,
      }));
    } catch {
      return [];
    }
  }

  // --- Source 6: Dev.to RSS ---
  private static async crawlDevTo(keyword: string): Promise<CrawlResult[]> {
    const encoded = encodeURIComponent(keyword);
    const url = `https://dev.to/search/feed_content?per_page=15&q=${encoded}`;
    try {
      const feed = await rssParser.parseURL(url);
      return (feed.items || []).map((item) => ({
        title: item.title || "",
        url: item.link || "",
        source: "Dev.to",
        snippet: item.contentSnippet || "",
        published_at: item.isoDate || null,
      }));
    } catch {
      return [];
    }
  }
}
