#!/usr/bin/env node
/**
 * Hot-Monitor 轻量监控脚本
 *
 * 自包含、零配置，一个命令完成多源爬取。
 *
 * 两种模式：
 *   --raw 模式（推荐）：只爬取原始数据，由 AI Agent 自行分析 — 无需任何 API Key
 *   默认模式：脚本内置启发式分析 + 可选 OpenRouter AI 增强
 *
 * 用法:
 *   node monitor.mjs -k "GPT-5" --raw          # AI Agent 用：只爬取，输出原始 JSON
 *   node monitor.mjs -k "GPT-5"                # CLI 用：内置分析 + 输出报告
 */

import { createRequire } from "module";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// ============== CLI 参数解析 ==============

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    keywords: [],
    sources: [],
    max: 10,
    format: "markdown",
    minScore: 60,
    output: null,
    verbose: false,
    help: false,
    raw: false,
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    switch (a) {
      case "-k":
      case "--keyword":
        opts.keywords.push(args[++i]);
        break;
      case "-s":
      case "--sources":
        opts.sources = args[++i].split(",").map((s) => s.trim().toLowerCase());
        break;
      case "-m":
      case "--max":
        opts.max = parseInt(args[++i]) || 10;
        break;
      case "-f":
      case "--format":
        opts.format = args[++i];
        break;
      case "--min-score":
        opts.minScore = parseInt(args[++i]);
        if (isNaN(opts.minScore)) opts.minScore = 60;
        break;
      case "-o":
      case "--output":
        opts.output = args[++i];
        break;
      case "--verbose":
      case "-v":
        opts.verbose = true;
        break;
      case "--raw":
        opts.raw = true;
        break;
      case "--help":
      case "-h":
        opts.help = true;
        break;
    }
  }

  // Support comma-separated keywords: -k "GPT-5, Claude 4"
  opts.keywords = opts.keywords.flatMap((k) =>
    k
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

  return opts;
}

function showHelp() {
  console.log(`
🔭 Hot-Monitor — AI 热点监控技能

用法: hot-monitor -k "关键词" [选项]

选项:
  -k, --keyword <词>    监控关键词 (必填，多个用逗号分隔)
  -s, --sources <源>     信息源筛选，逗号分隔: hn,hn-newest,github,juejin,bilibili,baidu
  -m, --max <数量>       每个源最多返回条数 (默认: 10)
  -f, --format <格式>    输出格式: markdown | json (默认: markdown)
  --min-score <分数>     AI 相关性最低阈值 (默认: 60)
  -o, --output <路径>    输出文件路径 (默认: stdout)
  --raw                  原始模式：仅爬取数据，跳过分析，输出 JSON（AI Agent 推荐）
  -v, --verbose          显示详细日志
  -h, --help             显示帮助

示例:
  hot-monitor -k "GPT-5" --raw               # AI Agent 模式（推荐）
  hot-monitor -k "GPT-5"                      # CLI 模式（内置分析）
  hot-monitor -k "Claude 4" -s juejin --raw   # 指定信息源的原始模式`);
}

// ============== 依赖加载 ==============

let axios, cheerio;
let depsLoaded = false;

function findNodeModules() {
  const candidates = [
    resolve(__dirname, "..", "..", "..", "backend", "node_modules"),
    resolve(__dirname, "..", "..", "..", "node_modules"),
    resolve(process.cwd(), "backend", "node_modules"),
    resolve(process.cwd(), "node_modules"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

function loadDeps() {
  if (depsLoaded) return;
  const nm = findNodeModules();
  if (nm) {
    const req = createRequire(resolve(nm, "dummy.js"));
    try {
      axios = req("axios");
    } catch {}
    try {
      cheerio = req("cheerio");
    } catch {}
  }
  if (!axios) console.warn("[Warn] axios not found, using built-in fetch");
  if (!cheerio)
    console.warn(
      "[Warn] cheerio not found, HTML-based sources will be skipped",
    );
  depsLoaded = true;
}

// ============== HTTP 工具 ==============

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0";

async function httpGet(url, extraHeaders = {}) {
  loadDeps();
  const headers = {
    "User-Agent": UA,
    Accept: "text/html,application/json,application/xml",
    ...extraHeaders,
  };
  if (axios) {
    const res = await axios.get(url, {
      headers,
      timeout: 10000,
      maxRedirects: 5,
    });
    return res.data;
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  const contentType = res.headers.get("content-type") || "";
  return contentType.includes("json") ? res.json() : res.text();
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ============== 爬虫源 ==============

const ALL_SOURCES = [
  { id: "hn", name: "Hacker News", fn: crawlHN },
  { id: "hn-newest", name: "HN Newest", fn: crawlHNNewest },
  { id: "github", name: "GitHub Trending", fn: crawlGitHub },
  { id: "juejin", name: "掘金", fn: crawlJuejin },
  { id: "bilibili", name: "B站", fn: crawlBilibili },
  { id: "baidu", name: "百度资讯", fn: crawlBaidu },
];

async function crawlHN(keyword, max) {
  const q = encodeURIComponent(keyword);
  const data = await httpGet(
    `https://hn.algolia.com/api/v1/search?query=${q}&tags=story&hitsPerPage=${max}`,
  );
  return (data.hits || []).map((h) => ({
    title: h.title || "",
    url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
    source: "Hacker News",
    snippet: `${h.points || 0} pts | ${h.num_comments || 0} comments`,
    published_at: h.created_at || null,
    engagement: { likes: h.points || 0, comments: h.num_comments || 0 },
  }));
}

async function crawlHNNewest(keyword, max) {
  const q = encodeURIComponent(keyword);
  const data = await httpGet(
    `https://hn.algolia.com/api/v1/search_by_date?query=${q}&tags=story&hitsPerPage=${max}`,
  );
  return (data.hits || []).map((h) => ({
    title: h.title || "",
    url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
    source: "HN Newest",
    snippet: `${h.points || 0} pts | ${h.num_comments || 0} comments`,
    published_at: h.created_at || null,
    engagement: { likes: h.points || 0, comments: h.num_comments || 0 },
  }));
}

async function crawlGitHub(keyword, max) {
  if (!cheerio) return [];
  const kw = keyword.toLowerCase();
  const html = await httpGet("https://github.com/trending");
  const $ = cheerio.load(html);
  const results = [];
  $("article.Box-row").each((_, el) => {
    const titleEl = $(el).find("h2 a");
    const title = titleEl.text().replace(/\s+/g, " ").trim();
    const desc = $(el).find("p").text().trim();
    const href = titleEl.attr("href") || "";
    if (title.toLowerCase().includes(kw) || desc.toLowerCase().includes(kw)) {
      results.push({
        title,
        url: href ? `https://github.com${href}` : "",
        source: "GitHub Trending",
        snippet: desc || title,
        published_at: null,
      });
    }
  });
  return results.slice(0, max);
}

async function crawlJuejin(keyword, max) {
  const q = encodeURIComponent(keyword);
  const data = await httpGet(
    `https://api.juejin.cn/search_api/v1/search?query=${q}&limit=${max}&sort_type=0`,
  );
  return (data?.data || []).map((item) => {
    const article = item?.result_model?.article_info || {};
    return {
      title: article.title || "",
      url: `https://juejin.cn/post/${item?.result_model?.article_id || ""}`,
      source: "掘金",
      snippet: article.brief_content || "",
      published_at: article.ctime
        ? new Date(parseInt(article.ctime) * 1000).toISOString()
        : null,
      engagement: {
        likes: article.digg_count || 0,
        comments: article.comment_count || 0,
        views: article.view_count || 0,
        shares: article.collect_count || 0,
      },
    };
  });
}

async function crawlBilibili(keyword, max) {
  const q = encodeURIComponent(keyword);
  const data = await httpGet(
    `https://api.bilibili.com/x/web-interface/search/all/v2?keyword=${q}&search_type=video`,
  );
  const groups = data?.data?.result || [];
  const vg = groups.find((g) => g.result_type === "video");
  const items = (vg?.data || [])
    .filter((it) => it.pubdate)
    .sort((a, b) => (b.pubdate || 0) - (a.pubdate || 0));
  return items.slice(0, max).map((item) => ({
    title: String(item.title || "").replace(/<[^>]*>/g, ""),
    url: item.arcurl || `https://www.bilibili.com/video/${item.aid || ""}`,
    source: "B站",
    snippet: String(item.description || "").slice(0, 200),
    published_at: item.pubdate
      ? new Date(item.pubdate * 1000).toISOString()
      : null,
    engagement: {
      views: item.play || 0,
      comments: item.comment || 0,
      likes: item.like || 0,
      shares: item.share || 0,
    },
  }));
}

async function crawlBaidu(keyword, max) {
  if (!cheerio) return [];
  const q = encodeURIComponent(keyword);
  const html = await httpGet(`https://www.baidu.com/s?wd=${q}&tn=news&rtt=1`);
  const $ = cheerio.load(html);
  const results = [];
  $(".result-op, .result, .c-container").each((_, el) => {
    const titleEl = $(el).find("h3 a, .c-title a");
    const title = titleEl.text().trim();
    const snippet = $(el)
      .find(".c-abstract, .c-summary, .c-span-last")
      .text()
      .trim();
    if (title && title.length > 5) {
      results.push({
        title,
        url: titleEl.attr("href") || "",
        source: "百度资讯",
        snippet: snippet || title,
        published_at: null,
      });
    }
  });
  return results.slice(0, max);
}

// ============== AI 分析 ==============

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

function loadEnv() {
  try {
    const envPath = resolve(process.cwd(), ".env");
    const env = readFileSync(envPath, "utf-8");
    for (const line of env.split("\n")) {
      const m = line.match(/^([A-Z_]+)\s*=\s*(.+)$/);
      if (m) process.env[m[1]] = process.env[m[1]] || m[2].trim();
    }
  } catch {}
  try {
    const envPath = resolve(process.cwd(), "backend", ".env");
    const env = readFileSync(envPath, "utf-8");
    for (const line of env.split("\n")) {
      const m = line.match(/^([A-Z_]+)\s*=\s*(.+)$/);
      if (m) process.env[m[1]] = process.env[m[1]] || m[2].trim();
    }
  } catch {}
}

async function aiAnalyze(keyword, item) {
  const heuristic = heuristicAnalyze(keyword, item);
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return heuristic;

  const model = process.env.OPENROUTER_MODEL || "deepseek/deepseek-v4-flash";
  const now = new Date().toISOString().slice(0, 10);

  const prompt = `你是信息相关性分析专家，当前日期 ${now}。判断内容是否与关键词"${keyword}"实质相关。

标题：${item.title}
摘要：${item.snippet}
来源：${item.source}
发布时间：${item.published_at || "未知"}

核心规则：
- 多词关键词需覆盖所有关键要素，仅匹配单个泛化词不判相关
- 标题党/蹭热度 → 不相关
- 评分：90-100(核心)/60-89(重点)/30-59(提及)/0-29(无关)
- 时效：新闻>30d/讨论>60d 降不相关

返回 JSON（不含 markdown）：
{"is_relevant":bool,"is_fake":bool,"relevance_score":0-100,"type":"news|project|paper|discussion","summary":"15字内关联点","reason":"1-2句理由"}`;

  try {
    loadDeps();
    let res;
    if (axios) {
      res = await axios.post(
        OPENROUTER_URL,
        {
          model,
          messages: [
            { role: "system", content: `日期:${now}。仅返回 JSON。` },
            { role: "user", content: prompt },
          ],
          temperature: 0.1,
          max_tokens: 300,
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          timeout: 30000,
        },
      );
    } else {
      const fetchRes = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: `日期:${now}` },
            { role: "user", content: prompt },
          ],
          temperature: 0.1,
          max_tokens: 300,
        }),
        signal: AbortSignal.timeout(30000),
      });
      res = await fetchRes.json();
    }

    const content =
      res.data?.choices?.[0]?.message?.content ||
      res.choices?.[0]?.message?.content ||
      "";
    const clean = content
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    const parsed = JSON.parse(clean.match(/\{[\s\S]*\}/)?.[0] || clean);

    // Merge: heuristic can override AI if it's strong
    const kwParts = keyword
      .toLowerCase()
      .split(/[\s\-_]+/)
      .filter((p) => p.length > 1);
    const titleMatch = kwParts.filter((p) =>
      item.title.toLowerCase().includes(p),
    ).length;
    if (
      heuristic.is_relevant &&
      heuristic.relevance_score > parsed.relevance_score &&
      titleMatch >= Math.ceil(kwParts.length / 2)
    ) {
      parsed.is_relevant = true;
      parsed.is_fake = false;
      parsed.relevance_score = Math.max(
        parsed.relevance_score,
        heuristic.relevance_score,
      );
    }
    return parsed;
  } catch {
    return heuristic;
  }
}

function heuristicAnalyze(keyword, item) {
  const tl = item.title.toLowerCase(),
    sl = item.snippet.toLowerCase(),
    kl = keyword.toLowerCase();
  const parts = kl.split(/[\s\-_]+/).filter((p) => p.length > 1);
  const total = parts.length;
  const tpm = parts.filter((p) => tl.includes(p)).length;
  const spm = parts.filter((p) => sl.includes(p)).length;
  const exact = tl.includes(kl);
  const minMatch = total <= 1 ? 1 : total === 2 ? 2 : Math.ceil(total / 2);
  const titleOk = tpm >= minMatch || exact;
  const snippetOk = spm >= minMatch;

  let score = 0;
  if (titleOk) score += 35;
  if (snippetOk) score += 15;
  if (item.snippet.length > 50) score += 5;

  if (item.published_at) {
    const days =
      (Date.now() - new Date(item.published_at).getTime()) / 86400000;
    if (days < 1) score += 15;
    else if (days < 3) score += 12;
    else if (days < 7) score += 8;
    else if (days < 14) score += 4;
    else if (days < 30) score += 0;
    else score -= 20;
  } else score -= 5;

  if (["Hacker News", "HN Newest"].includes(item.source)) score += 5;

  const adWords = [
    "广告",
    "推广",
    "sponsored",
    "ad",
    "promo",
    "coupon",
    "deal",
    "buy now",
  ];
  const isAd = adWords.some((w) => tl.includes(w) || sl.includes(w));

  const typeMap = { "GitHub Trending": "project", 百度资讯: "news" };
  const type = typeMap[item.source] || "discussion";

  return {
    is_relevant: !isAd && score > 0,
    is_fake: isAd || score < 10,
    relevance_score: Math.min(score, 100),
    type,
    summary: item.snippet.slice(0, 150) || item.title,
    reason: isAd
      ? "疑似广告"
      : titleOk
        ? `匹配${tpm}/${total}部分`
        : score >= 60
          ? "部分匹配"
          : `不足(匹配${tpm}/${total})`,
  };
}

// ============== 主流程 ==============

async function run(opts) {
  loadEnv();

  const sources = ALL_SOURCES.filter(
    (s) => opts.sources.length === 0 || opts.sources.includes(s.id),
  );

  if (sources.length === 0) {
    console.error("错误: 没有可用的信息源，请检查 --sources 参数");
    process.exit(1);
  }

  const allResults = [];
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);

  if (opts.verbose)
    console.log(`[Monitor] 关键词: ${opts.keywords.join(", ")}`);
  if (opts.verbose)
    console.log(`[Monitor] 信息源: ${sources.map((s) => s.name).join(", ")}`);

  for (const kw of opts.keywords) {
    if (opts.verbose) console.log(`\n[Monitor] 搜索: "${kw}"`);

    for (const src of sources) {
      try {
        if (opts.verbose) process.stdout.write(`  ${src.name}... `);
        const items = await src.fn(kw, opts.max);
        if (opts.verbose) console.log(`${items.length} 条`);

        const seen = new Set(allResults.map((r) => r.item.url.toLowerCase()));
        for (const item of items) {
          if (!seen.has(item.url.toLowerCase())) {
            seen.add(item.url.toLowerCase());
            allResults.push({ keyword: kw, item });
          }
        }
      } catch (e) {
        if (opts.verbose) console.log(`失败: ${e.message}`);
      }
      await sleep(2000); // 源间间隔 2s
    }
  }

  if (opts.verbose) console.log(`\n[Monitor] 去重后共 ${allResults.length} 条`);

  // ── --raw 模式：只输出原始爬取数据，由调用方 AI Agent 自行分析 ──
  if (opts.raw) {
    const rawOutput = JSON.stringify(
      {
        meta: {
          keywords: opts.keywords,
          time: now,
          sources: sources.map((s) => s.name),
          total: allResults.length,
        },
        results: allResults.map(({ keyword, item }) => ({
          keyword,
          title: item.title,
          url: item.url,
          source: item.source,
          snippet: item.snippet,
          published_at: item.published_at,
          engagement: item.engagement || {},
        })),
      },
      null,
      2,
    );
    if (opts.output) {
      writeFileSync(resolve(process.cwd(), opts.output), rawOutput, "utf-8");
      if (opts.verbose) console.log(`✓ 原始数据已保存到 ${opts.output}`);
    } else {
      console.log(rawOutput);
    }
    return;
  }

  // ── 默认模式：内置 AI 分析（启发式 + 可选 OpenRouter）──
  if (opts.verbose) console.log(`[Monitor] AI 分析中...`);

  const analyzed = [];
  for (const { keyword, item } of allResults) {
    const analysis = await aiAnalyze(keyword, item);
    if (!analysis.is_fake && analysis.relevance_score >= opts.minScore) {
      analyzed.push({ keyword, item, analysis });
    }
    await sleep(500);
  }

  if (opts.verbose)
    console.log(
      `[Monitor] AI 筛选后 ${analyzed.length} 条 (阈值≥${opts.minScore})`,
    );
  analyzed.sort(
    (a, b) => b.analysis.relevance_score - a.analysis.relevance_score,
  );

  const output =
    opts.format === "json"
      ? formatJSON(analyzed, opts, now)
      : formatMarkdown(analyzed, opts, now);
  if (opts.output) {
    writeFileSync(resolve(process.cwd(), opts.output), output, "utf-8");
    console.log(`✓ 报告已保存到 ${opts.output}`);
  } else {
    console.log(output);
  }
}

function formatMarkdown(results, opts, now) {
  const lines = [];
  lines.push(`# 🔭 热点监控报告\n`);
  lines.push(`**关键词：** ${opts.keywords.join(", ")}`);
  lines.push(`**监控时间：** ${now}`);
  lines.push(
    `**信息源：** ${opts.sources.length ? opts.sources.join(", ") : "全部"}`,
  );
  lines.push(`**最低评分：** ${opts.minScore}\n`);
  lines.push(`---\n`);
  lines.push(`## 📊 概览\n`);
  lines.push(`| 指标 | 数值 |`);
  lines.push(`|------|------|`);
  lines.push(`| 总发现 | ${results.length} 条 |`);
  lines.push(
    `| 高相关 (≥80) | ${results.filter((r) => r.analysis.relevance_score >= 80).length} 条 |`,
  );
  lines.push(
    `| 中相关 (60-79) | ${results.filter((r) => r.analysis.relevance_score < 80).length} 条 |`,
  );
  lines.push("");

  if (results.length === 0) {
    lines.push(
      "> ⚠️ 未发现符合条件的热点内容。建议：调整关键词、降低评分阈值、或稍后再试。\n",
    );
    return lines.join("\n");
  }

  // 高相关热点
  const high = results.filter((r) => r.analysis.relevance_score >= 80);
  if (high.length > 0) {
    lines.push(`## 🔥 高相关热点 (≥80分)\n`);
    for (const { keyword, item, analysis } of high) {
      const freshness = item.published_at
        ? Math.floor(
            (Date.now() - new Date(item.published_at).getTime()) / 86400000,
          )
        : null;
      const freshLabel =
        freshness === 0
          ? "今天"
          : freshness === 1
            ? "昨天"
            : freshness
              ? `${freshness}天前`
              : "未知";
      const typeLabel =
        {
          news: "📰 新闻",
          project: "📦 项目",
          paper: "📄 论文",
          discussion: "💬 讨论",
        }[analysis.type] || "📌 其他";
      lines.push(`### [${item.title}](${item.url})`);
      lines.push(
        `- **来源：** ${item.source} | **评分：** ${analysis.relevance_score}`,
      );
      lines.push(
        `- **类型：** ${typeLabel} | **关键词：** ${keyword} | **时间：** ${freshLabel}`,
      );
      lines.push(`- **摘要：** ${analysis.summary}`);
      if (
        item.engagement &&
        Object.values(item.engagement).some((v) => v > 0)
      ) {
        const eng = [];
        if (item.engagement.views)
          eng.push(`👁 ${fmtNum(item.engagement.views)}`);
        if (item.engagement.comments)
          eng.push(`💬 ${fmtNum(item.engagement.comments)}`);
        if (item.engagement.likes)
          eng.push(`❤ ${fmtNum(item.engagement.likes)}`);
        lines.push(`- **互动：** ${eng.join(" | ")}`);
      }
      lines.push(`- **分析：** ${analysis.reason}\n`);
    }
  }

  // 全部列表
  lines.push(`---\n`);
  lines.push(`## 📋 全部发现\n`);
  lines.push(`| 评分 | 标题 | 来源 | 关键词 | 时间 |`);
  lines.push(`|------|------|------|--------|------|`);
  for (const { keyword, item, analysis } of results) {
    const freshness = item.published_at
      ? Math.floor(
          (Date.now() - new Date(item.published_at).getTime()) / 86400000,
        )
      : null;
    const freshLabel =
      freshness === 0
        ? "今天"
        : freshness === 1
          ? "昨天"
          : freshness
            ? `${freshness}天前`
            : "—";
    const title =
      item.title.length > 40 ? item.title.slice(0, 40) + "..." : item.title;
    const escapedTitle = title.replace(/\|/g, "\\|");
    lines.push(
      `| ${analysis.relevance_score} | [${escapedTitle}](${item.url}) | ${item.source} | ${keyword} | ${freshLabel} |`,
    );
  }
  lines.push("");

  return lines.join("\n");
}

function formatJSON(results, opts, now) {
  return JSON.stringify(
    {
      meta: {
        keywords: opts.keywords,
        time: now,
        minScore: opts.minScore,
        total: results.length,
      },
      results: results.map(({ keyword, item, analysis }) => ({
        keyword,
        title: item.title,
        url: item.url,
        source: item.source,
        snippet: item.snippet,
        published_at: item.published_at,
        relevance_score: analysis.relevance_score,
        type: analysis.type,
        summary: analysis.summary,
        reason: analysis.reason,
        engagement: item.engagement || {},
      })),
    },
    null,
    2,
  );
}

function fmtNum(n) {
  if (n >= 10000) return (n / 10000).toFixed(1) + "万";
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(n);
}

// ============== 入口 ==============

const opts = parseArgs();
if (opts.help || opts.keywords.length === 0) {
  showHelp();
  process.exit(opts.help ? 0 : 1);
}

run(opts).catch((e) => {
  console.error(`错误: ${e.message}`);
  if (opts.verbose) console.error(e.stack);
  process.exit(1);
});
