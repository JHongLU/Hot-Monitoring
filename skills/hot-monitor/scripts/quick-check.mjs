#!/usr/bin/env node
/**
 * Hot-Monitor 快速查询脚本
 *
 * 当完整后端正在运行时，快速查询已有的发现记录。
 * 如果后端未运行，会自动尝试启动。
 *
 * 用法:
 *   node quick-check.mjs --stats          # 统计概览
 *   node quick-check.mjs -k "GPT-5"       # 按关键词查询
 *   node quick-check.mjs --today -l 5     # 今日最新 5 条
 */

const BASE_URL = process.env.MONITOR_API || "http://localhost:3001/api";

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    keyword: null,
    limit: 10,
    today: false,
    stats: false,
    help: false,
  };
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "-k":
      case "--keyword":
        opts.keyword = args[++i];
        break;
      case "-l":
      case "--limit":
        opts.limit = parseInt(args[++i]) || 10;
        break;
      case "--today":
        opts.today = true;
        break;
      case "--stats":
        opts.stats = true;
        break;
      case "-h":
      case "--help":
        opts.help = true;
        break;
    }
  }
  return opts;
}

async function checkHealth() {
  try {
    const res = await fetch(`${BASE_URL}/health`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function startServer() {
  const { spawn } = await import("child_process");
  const { resolve } = await import("path");
  const { fileURLToPath } = await import("url");
  const __dirname = resolve(
    fileURLToPath(import.meta.url),
    "..",
    "..",
    "..",
    "..",
  );

  console.log("[Quick-Check] 后端未运行，正在启动...");
  const child = spawn("node", ["--loader", "ts-node/esm", "src/index.ts"], {
    cwd: resolve(__dirname, "backend"),
    stdio: "ignore",
    detached: true,
  });
  child.unref();

  // Wait for server to be ready
  for (let i = 0; i < 15; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await checkHealth()) {
      console.log("[Quick-Check] 后端已启动");
      return true;
    }
  }
  console.error("[Quick-Check] 后端启动超时");
  return false;
}

async function fetchAPI(path) {
  const res = await fetch(`${BASE_URL}${path}`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

async function run() {
  const opts = parseArgs();
  if (opts.help) {
    console.log(
      "用法: node quick-check.mjs [选项]\n  --stats    统计概览\n  -k <词>    按关键词查询\n  --today    仅今日\n  -l <数量>  条数 (默认10)",
    );
    return;
  }

  if (!(await checkHealth())) {
    const started = await startServer();
    if (!started) {
      console.error("无法连接后端");
      process.exit(1);
    }
  }

  try {
    if (opts.stats) {
      const stats = await fetchAPI("/discoveries/stats");
      console.log("📊 Hot-Monitor 统计");
      console.log(
        `  总发现: ${stats.total}  真实: ${stats.realCount}  今日: ${stats.today}`,
      );
      if (stats.sourceStats) {
        console.log("  来源分布:");
        stats.sourceStats.forEach((s) =>
          console.log(`    ${s.source}: ${s.count}`),
        );
      }
      return;
    }

    const params = new URLSearchParams();
    params.set("limit", String(opts.limit));
    params.set("sort", "discovered_at");
    params.set("order", "desc");
    if (opts.keyword) {
      // First find keyword ID
      const kws = await fetchAPI("/keywords");
      const kw = kws.find((k) => k.keyword === opts.keyword);
      if (kw) params.set("keyword_id", String(kw.id));
    }
    if (opts.today) params.set("max_days", "1");

    const data = await fetchAPI(`/discoveries?${params.toString()}`);
    console.log(JSON.stringify(data, null, 2));
  } catch (e) {
    console.error(`错误: ${e.message}`);
    process.exit(1);
  }
}

run();
