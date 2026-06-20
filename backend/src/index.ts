import express from "express";
import cors from "cors";
import { initializeDatabase } from "./db/database.js";
import { keywordsRouter } from "./routes/keywords.js";
import { discoveriesRouter } from "./routes/discoveries.js";
import { monitorRouter } from "./routes/monitor.js";
import { eventsRouter } from "./routes/events.js";
import { settingsRouter } from "./routes/settings.js";
import { SchedulerService } from "./services/scheduler.service.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api/keywords", keywordsRouter);
app.use("/api/discoveries", discoveriesRouter);
app.use("/api/monitor", monitorRouter);
app.use("/api/events", eventsRouter);
app.use("/api/settings", settingsRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

initializeDatabase().then(() => {
  const scheduler = SchedulerService.getInstance();
  scheduler.start();

  app.listen(PORT, () => {
    console.log(`[Server] Mot-Monitoring running on http://localhost:${PORT}`);
    console.log(`[Server] SSE events at http://localhost:${PORT}/api/events`);
  });
});

export default app;
