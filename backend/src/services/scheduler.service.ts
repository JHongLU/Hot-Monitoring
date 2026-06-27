import cron from "node-cron";
import { queryAll, runAndSave, queryOne } from "../db/database.js";
import { CrawlerService } from "./crawler.service.js";
import { AIService } from "./ai.service.js";
import { NotificationService } from "./notification.service.js";
import type { Keyword, Discovery } from "../types/index.js";

export class SchedulerService {
  private static instance: SchedulerService;
  private task: cron.ScheduledTask | null = null;
  private isRunning = false;

  static getInstance(): SchedulerService {
    if (!SchedulerService.instance)
      SchedulerService.instance = new SchedulerService();
    return SchedulerService.instance;
  }

  /** 关键词查询扩展：生成搜索变体，提高召回率 */
  static expandQueries(keyword: string): string[] {
    const parts = keyword
      .toLowerCase()
      .split(/[\s\-_]+/)
      .filter((p) => p.length > 1);
    if (parts.length <= 1) return [keyword]; // 单字关键词不扩展

    const variants: string[] = [keyword];
    const seen = new Set([keyword.toLowerCase()]);

    // 滑动窗口：取 2~N-1 个连续词组
    for (let w = 2; w <= parts.length - 1; w++) {
      for (let i = 0; i <= parts.length - w; i++) {
        const v = parts.slice(i, i + w).join(" ");
        if (!seen.has(v)) {
          seen.add(v);
          variants.push(v);
        }
      }
    }

    // 最多3个扩展查询，避免过多API调用
    return variants.slice(0, 4);
  }

  start(): void {
    const interval = this.getInterval();
    const cronExpr = `*/${interval} * * * *`;
    console.log(
      `[Scheduler] Starting with interval: every ${interval} minutes`,
    );

    this.task = cron.schedule(
      cronExpr,
      () => {
        this.runOnce();
      },
      {
        name: "mot-monitor-crawl",
        noOverlap: true,
      },
    );

    console.log("[Scheduler] Running initial crawl...");
    this.runOnce();
  }

  stop(): void {
    this.task?.stop();
  }

  private getInterval(): number {
    const row = queryOne<{ value: string }>(
      "SELECT value FROM settings WHERE key = 'crawl_interval'",
    );
    return row ? Math.max(1, parseInt(row.value) || 10) : 10;
  }

  async runOnce(): Promise<void> {
    if (this.isRunning) {
      console.log("[Scheduler] Already running");
      return;
    }
    this.isRunning = true;
    AIService.resetWarnings();
    const notifier = NotificationService.getInstance();
    notifier.notifyStatus("crawling");

    try {
      const keywords = queryAll<Keyword>(
        "SELECT * FROM keywords WHERE enabled = 1",
      );
      console.log(`[Scheduler] Processing ${keywords.length} keywords`);

      for (const kw of keywords) {
        // Query Expansion: 生成多个搜索变体提高召回率
        const queries = SchedulerService.expandQueries(kw.keyword);
        notifier.notifyLog(
          `正在搜索: "${kw.keyword}"${queries.length > 1 ? ` (含 ${queries.length - 1} 个扩展查询)` : ""}`,
          "info",
        );

        // 并行爬取所有查询变体
        const allResults = await CrawlerService.crawlAll(kw.keyword);
        for (let i = 1; i < queries.length; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const extra = await CrawlerService.crawlAll(queries[i]);
          // 合并去重
          const seen = new Set(allResults.map((r) => r.url.toLowerCase()));
          for (const item of extra) {
            if (!seen.has(item.url.toLowerCase())) {
              seen.add(item.url.toLowerCase());
              allResults.push(item);
            }
          }
        }

        notifier.notifyLog(
          `"${kw.keyword}" 获取 ${allResults.length} 条，AI 分析中…`,
          "info",
        );

        let newCount = 0;
        for (const item of allResults) {
          // Pre-filter: skip items that are clearly outdated
          if (item.published_at) {
            const daysSince =
              (Date.now() - new Date(item.published_at).getTime()) / 86400000;
            const isNews =
              item.source === "百度资讯" ||
              item.source === "Bing News" ||
              item.source === "DuckDuckGo";
            const isPaper = item.source === "ArXiv";
            const isCommunity =
              item.source === "B站" ||
              item.source === "掘金" ||
              item.source === "GitHub Trending";
            const maxAge = isNews ? 30 : isPaper ? 365 : isCommunity ? 90 : 60;
            if (daysSince > maxAge) {
              continue;
            }
          }

          const existing = queryOne<{ id: number }>(
            "SELECT id FROM discoveries WHERE url = ?",
            [item.url],
          );
          if (existing) continue;

          const analysis = await AIService.analyzeRelevance(kw.keyword, item);
          await new Promise((r) => setTimeout(r, 500));

          if (
            analysis.is_relevant &&
            !analysis.is_fake &&
            analysis.relevance_score >= 60
          ) {
            const eng = item.engagement || {};
            runAndSave(
              `INSERT INTO discoveries (keyword_id, title, url, source, summary, relevance_score, is_fake, published_at, content_type, ai_reason, likes, comments, views, shares)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                kw.id,
                item.title,
                item.url,
                item.source,
                analysis.summary,
                analysis.relevance_score,
                0,
                item.published_at,
                analysis.type || "",
                analysis.reason || "",
                eng.likes || 0,
                eng.comments || 0,
                eng.views || 0,
                eng.shares || 0,
              ],
            );
            newCount++;

            const lastId = queryOne<{ id: number }>(
              "SELECT last_insert_rowid() as id",
            );
            const discovery = lastId
              ? queryOne<Discovery>("SELECT * FROM discoveries WHERE id = ?", [
                  lastId.id,
                ])
              : null;
            if (discovery)
              notifier.notifyDiscovery({ ...discovery, keyword: kw.keyword });
          }
        }
        notifier.notifyLog(
          `"${kw.keyword}" 发现 ${newCount} 条新热点`,
          newCount > 0 ? "warn" : "info",
        );
      }

      notifier.notifyStatus("idle");
    } catch (error: unknown) {
      console.error("[Scheduler] Error:", error);
      notifier.notifyLog(
        `出错: ${error instanceof Error ? error.message : "Unknown"}`,
        "error",
      );
      notifier.notifyStatus("error");
    } finally {
      this.isRunning = false;
    }
  }
}
