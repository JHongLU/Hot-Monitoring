import { Router } from "express";
import { SchedulerService } from "../services/scheduler.service.js";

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
