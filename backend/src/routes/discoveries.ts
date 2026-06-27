import { Router } from "express";
import { queryAll, queryOne } from "../db/database.js";
import type { Discovery } from "../types/index.js";

export const discoveriesRouter = Router();

// Source credibility weights for hot score
const SOURCE_WEIGHTS: Record<string, number> = {
  "Hacker News": 80,
  "HN Newest": 75,
  "GitHub Trending": 60,
  百度资讯: 75,
  掘金: 78,
  B站: 72,
  知乎: 78,
  "Bing News": 75,
  DuckDuckGo: 60,
};

function hotScore(d: Discovery & { keyword?: string }): number {
  const rel = (d.relevance_score || 0) * 0.4;
  const freshness = d.published_at
    ? Math.max(
        0,
        100 -
          ((Date.now() - new Date(d.published_at).getTime()) / 86400000) * 3.3,
      ) * 0.4
    : 20 * 0.4;
  const sourceW = (SOURCE_WEIGHTS[d.source] || 50) * 0.2;
  return Math.round((rel + freshness + sourceW) * 10) / 10;
}

discoveriesRouter.get("/", (req, res) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  const sort = (req.query.sort as string) || "discovered_at";
  const order = (req.query.order as string) || "desc";
  const typeFilter = req.query.type as string;
  const keywordId = req.query.keyword_id as string;
  const minScore =
    req.query.min_score !== undefined
      ? parseInt(req.query.min_score as string)
      : 60; // 默认过滤 <60 分
  const maxDays = parseInt(req.query.max_days as string) || 0;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (keywordId) {
    conditions.push("d.keyword_id = ?");
    params.push(keywordId);
  }
  if (minScore > 0) {
    conditions.push("d.relevance_score >= ?");
    params.push(minScore);
  }
  if (maxDays > 0) {
    conditions.push(
      `d.discovered_at >= datetime('now', '-' || ? || ' days', 'localtime')`,
    );
    params.push(maxDays);
  }

  const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";

  // Validate sort field to prevent injection
  const allowedSorts = ["discovered_at", "published_at", "relevance_score"];
  const sortField = allowedSorts.includes(sort) ? sort : "discovered_at";
  const sortDir = order === "asc" ? "ASC" : "DESC";

  let sql = `SELECT d.*, k.keyword FROM discoveries d LEFT JOIN keywords k ON d.keyword_id = k.id ${where}`;
  sql += ` ORDER BY d.${sortField} ${sortDir} LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  let data = queryAll<Discovery & { keyword: string }>(sql, params);

  // Post-filter by type & compute hot score
  if (typeFilter) {
    data = data.filter((d: any) => d.summary && d.summary.length > 0); // crude type filter fallback
  }

  // Attach hot score and sort if requested
  const withHotScore = data.map((d) => ({ ...d, hot_score: hotScore(d) }));
  if (sort === "hot_score") {
    withHotScore.sort((a, b) =>
      order === "asc" ? a.hot_score - b.hot_score : b.hot_score - a.hot_score,
    );
  }

  const countSql = `SELECT COUNT(*) as count FROM discoveries d ${where}`;
  const total = queryOne<{ count: number }>(countSql, params.slice(0, -2)); // exclude limit/offset

  res.json({ data: withHotScore, total: total?.count ?? 0, page, limit });
});

discoveriesRouter.get("/stats", (_req, res) => {
  const total = queryOne<{ count: number }>(
    "SELECT COUNT(*) as count FROM discoveries",
  );
  const realCount = queryOne<{ count: number }>(
    "SELECT COUNT(*) as count FROM discoveries WHERE is_fake = 0",
  );
  const today = queryOne<{ count: number }>(
    "SELECT COUNT(*) as count FROM discoveries WHERE date(discovered_at) = date('now', 'localtime')",
  );
  const sourceStats = queryAll<{ source: string; count: number }>(
    "SELECT source, COUNT(*) as count FROM discoveries GROUP BY source ORDER BY count DESC",
  );

  res.json({
    total: total?.count ?? 0,
    realCount: realCount?.count ?? 0,
    today: today?.count ?? 0,
    sourceStats,
  });
});
