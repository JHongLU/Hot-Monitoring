import { Router } from "express";
import { SchedulerService } from "../services/scheduler.service.js";
import { runAndSave, queryOne } from "../db/database.js";

export const monitorRouter = Router();

// POST trigger manual crawl
monitorRouter.post("/trigger", async (_req, res) => {
  try {
    const scheduler = SchedulerService.getInstance();
    await scheduler.runOnce();
    res.json({ success: true, message: "Manual crawl completed" });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ success: false, error: message });
  }
});

// DELETE discoveries by source
monitorRouter.delete("/source/:source", (req, res) => {
  const { source } = req.params;
  const decoded = decodeURIComponent(source);
  runAndSave("DELETE FROM discoveries WHERE source = ?", [decoded]);
  res.json({ success: true, deleted: decoded });
});

// POST cleanup low-score discoveries (relevance_score < 60)
monitorRouter.post("/cleanup", (req, res) => {
  const minScore = parseInt((req.query.min_score as string) || "60");
  const before =
    queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM discoveries")?.cnt ||
    0;
  runAndSave("DELETE FROM discoveries WHERE relevance_score < ?", [minScore]);
  const after =
    queryOne<{ cnt: number }>("SELECT COUNT(*) as cnt FROM discoveries")?.cnt ||
    0;
  res.json({
    success: true,
    deleted: before - after,
    before,
    after,
    threshold: minScore,
  });
});
