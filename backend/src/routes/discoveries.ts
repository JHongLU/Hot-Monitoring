import { Router } from "express";
import { queryAll, queryOne } from "../db/database.js";
import type { Discovery } from "../types/index.js";

export const discoveriesRouter = Router();

discoveriesRouter.get("/", (req, res) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const offset = (page - 1) * limit;
  const keywordId = req.query.keyword_id as string;

  let sql =
    "SELECT d.*, k.keyword FROM discoveries d LEFT JOIN keywords k ON d.keyword_id = k.id";
  const params: unknown[] = [];

  if (keywordId) {
    sql += " WHERE d.keyword_id = ?";
    params.push(keywordId);
  }

  sql += " ORDER BY d.discovered_at DESC LIMIT ? OFFSET ?";
  params.push(limit, offset);

  const data = queryAll<Discovery & { keyword: string }>(sql, params);
  const total = queryOne<{ count: number }>(
    "SELECT COUNT(*) as count FROM discoveries",
  );
  res.json({ data, total: total?.count ?? 0, page, limit });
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
