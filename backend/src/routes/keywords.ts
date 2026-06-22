import { Router } from "express";
import { queryAll, runAndSave, queryOne } from "../db/database.js";
import type { Keyword } from "../types/index.js";

export const keywordsRouter = Router();

keywordsRouter.get("/", (_req, res) => {
  res.json(
    queryAll<Keyword>("SELECT * FROM keywords ORDER BY created_at DESC"),
  );
});

keywordsRouter.post("/", (req, res) => {
  const { keyword, category } = req.body;
  if (!keyword?.trim()) {
    res.status(400).json({ error: "Keyword is required" });
    return;
  }
  const id = runAndSave(
    "INSERT INTO keywords (keyword, category) VALUES (?, ?)",
    [keyword.trim(), category || ""],
  );
  // Return the created keyword directly
  const created: Keyword = {
    id,
    keyword: keyword.trim(),
    category: category || "",
    enabled: 1,
    created_at: new Date().toISOString().replace("T", " ").slice(0, 19),
  };
  res.status(201).json(created);
});

keywordsRouter.delete("/:id", (req, res) => {
  runAndSave("DELETE FROM keywords WHERE id = ?", [req.params.id]);
  res.json({ success: true });
});

keywordsRouter.put("/:id", (req, res) => {
  const { enabled } = req.body;
  runAndSave("UPDATE keywords SET enabled = ? WHERE id = ?", [
    enabled ? 1 : 0,
    req.params.id,
  ]);
  res.json(
    queryOne<Keyword>("SELECT * FROM keywords WHERE id = ?", [req.params.id]),
  );
});
