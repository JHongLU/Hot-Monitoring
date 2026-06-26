import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "..", "data", "mot-monitor.db");

let db: SqlJsDatabase;

function saveDb() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

export async function initializeDatabase(): Promise<void> {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    const dataDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    db = new SQL.Database();
  }

  db.run("PRAGMA foreign_keys = ON");

  db.run(`CREATE TABLE IF NOT EXISTS keywords (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword TEXT NOT NULL,
    category TEXT DEFAULT '',
    enabled INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);

  db.run(`CREATE TABLE IF NOT EXISTS discoveries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    keyword_id INTEGER,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    source TEXT NOT NULL,
    summary TEXT DEFAULT '',
    relevance_score REAL DEFAULT 0,
    is_fake INTEGER DEFAULT 0,
    published_at DATETIME,
    discovered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (keyword_id) REFERENCES keywords(id) ON DELETE CASCADE)`);

  db.run(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL)`);

  db.run(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('crawl_interval', '10')",
  );
  db.run(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_model', 'deepseek/deepseek-v4-flash')",
  );

  // Migration: add new columns if they don't exist (sql.js doesn't support IF NOT EXISTS for ALTER)
  const colExists = (table: string, col: string) => {
    try {
      db.run(`ALTER TABLE ${table} ADD COLUMN ${col}`);
      return false;
    } catch {
      return true;
    }
  };
  colExists("discoveries", "content_type TEXT DEFAULT ''");
  colExists("discoveries", "ai_reason TEXT DEFAULT ''");
  colExists("discoveries", "likes INTEGER DEFAULT 0");
  colExists("discoveries", "comments INTEGER DEFAULT 0");
  colExists("discoveries", "views INTEGER DEFAULT 0");
  colExists("discoveries", "shares INTEGER DEFAULT 0");

  saveDb();
  console.log("[DB] Database initialized successfully");
}

export function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): T[] {
  const stmt = db.prepare(sql);
  if (params.length > 0) stmt.bind(params);
  const results: T[] = [];
  while (stmt.step()) results.push(stmt.getAsObject() as unknown as T);
  stmt.free();
  return results;
}

export function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): T | undefined {
  return queryAll<T>(sql, params)[0];
}

export function runAndSave(sql: string, params: unknown[] = []): number {
  db.run(sql, params);
  // Use exec to get last insert rowid reliably
  const rows: { id: number }[] = [];
  db.exec("SELECT last_insert_rowid() as id");
  // sql.js exec returns results differently; use prepare instead
  const stmt = db.prepare("SELECT last_insert_rowid() as id");
  if (stmt.step()) {
    const row = stmt.getAsObject() as unknown as { id: number };
    stmt.free();
    saveDb();
    return row.id;
  }
  stmt.free();
  saveDb();
  return 0;
}

export { db };
