import { Router } from "express";
import { queryAll, runAndSave } from "../db/database.js";

export const settingsRouter = Router();

settingsRouter.get("/", (_req, res) => {
  const rows = queryAll<{ key: string; value: string }>(
    "SELECT key, value FROM settings",
  );
  const settings: Record<string, string> = {};
  rows.forEach((r) => {
    settings[r.key] = r.value;
  });
  res.json(settings);
});

settingsRouter.put("/", (req, res) => {
  const updates = req.body as Record<string, string>;
  for (const [key, value] of Object.entries(updates)) {
    runAndSave("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [
      key,
      String(value),
    ]);
  }
  res.json({ success: true });
});
