import axios from "axios";
import type { AIAnalysis, CrawlResult } from "../types/index.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const API_KEY = process.env.OPENROUTER_API_KEY || "";
const MODEL = process.env.OPENROUTER_MODEL || "deepseek/deepseek-v4-flash";

export class AIService {
  private static aiFailed = false; // Track if AI already reported failure this cycle
  private static warnOnce = false;

  static resetWarnings(): void {
    AIService.aiFailed = false;
    AIService.warnOnce = false;
  }

  static async analyzeRelevance(
    keyword: string,
    item: CrawlResult,
  ): Promise<AIAnalysis> {
    // 始终计算启发式分析作为保底
    const heuristic = AIService.heuristicAnalysis(keyword, item);

    if (!API_KEY) {
      if (!AIService.warnOnce) {
        console.warn("[AI] No API key configured, using heuristic analysis");
        AIService.warnOnce = true;
      }
      return heuristic;
    }

    const now = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const prompt = `你是一个信息时效性分析专家。当前日期是 ${now}。请分析以下内容是否是关于"${keyword}"的真实近期热点。

标题：${item.title}
摘要：${item.snippet}
来源：${item.source}
链接：${item.url}
发布时间：${item.published_at || "未知"}

判断标准（重点关注时效性）：
1. 内容是否真正与关键词相关（非标题党、非蹭热度）
2. 是否为近期实质性更新/事件 — 超过30天的新闻/讨论/项目应标记为不相关
3. 来源是否可信
4. 发布时间是否在近期（新闻类<7天，论文类<90天，项目类<30天优先）
5. 分类: "news"(媒体报道) / "project"(开源项目/工具) / "paper"(学术论文) / "discussion"(社区讨论)

请严格以 JSON 格式返回（不要包含 markdown 代码块标记）：
{"is_relevant": true/false, "is_fake": true/false, "relevance_score": 0-100, "type": "news|project|paper|discussion", "summary": "一句话中文摘要", "reason": "简短判断理由"}`;

    try {
      const response = await axios.post(
        OPENROUTER_URL,
        {
          model: MODEL,
          messages: [
            {
              role: "system",
              content:
                `你是一个信息分析助手，当前日期是 ${now}。请基于当前日期判断内容时效性。仅返回 JSON 格式结果，不要包含 markdown 代码块。`,
            },
            { role: "user", content: prompt },
          ],
          temperature: 0.1,
          max_tokens: 300,
        },
        {
          headers: {
            Authorization: `Bearer ${API_KEY}`,
            "Content-Type": "application/json",
          },
          timeout: 30000,
        },
      );

      const content = response.data.choices?.[0]?.message?.content || "";
      // Clean markdown code blocks if present
      const cleanContent = content
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      // Log first success for debugging
      if (!AIService.aiFailed && !AIService.warnOnce) {
        console.log(`[AI] Response preview: ${cleanContent.slice(0, 150)}…`);
      }

      try {
        const aiResult = JSON.parse(cleanContent) as AIAnalysis;
        // 合并启发式：取两者中更高的相关性判断
        if (heuristic.is_relevant && heuristic.relevance_score > aiResult.relevance_score) {
          aiResult.is_relevant = true;
          aiResult.is_fake = false;
          aiResult.relevance_score = Math.max(aiResult.relevance_score, heuristic.relevance_score);
        }
        return aiResult;
      } catch {
        // Try to extract JSON from text
        const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const aiResult = JSON.parse(jsonMatch[0]) as AIAnalysis;
          if (heuristic.is_relevant && heuristic.relevance_score > aiResult.relevance_score) {
            aiResult.is_relevant = true;
            aiResult.is_fake = false;
            aiResult.relevance_score = Math.max(aiResult.relevance_score, heuristic.relevance_score);
          }
          return aiResult;
        }
        throw new Error("No valid JSON in response");
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      const isAxiosError =
        error && typeof error === "object" && "response" in error;
      const statusCode = isAxiosError ? (error as any).response?.status : null;

      if (!AIService.aiFailed) {
        if (statusCode === 402) {
          console.warn(`[AI] OpenRouter 402 — 余额不足，使用启发式分析`);
        } else {
          console.warn(
            `[AI] API error${statusCode ? ` (${statusCode})` : ""}: ${msg} — using heuristic fallback`,
          );
        }
        AIService.aiFailed = true;
      }
      return AIService.heuristicAnalysis(keyword, item);
    }
  }

  private static heuristicAnalysis(
    keyword: string,
    item: CrawlResult,
  ): AIAnalysis {
    const titleLower = item.title.toLowerCase();
    const snippetLower = item.snippet.toLowerCase();
    const keywordLower = keyword.toLowerCase();

    // Split keyword into parts for partial matching
    const keywordParts = keywordLower
      .split(/[\s\-_]+/)
      .filter((p) => p.length > 1);

    // Check if any keyword part matches
    const titleMatch =
      keywordParts.some((p) => titleLower.includes(p)) ||
      titleLower.includes(keywordLower);
    const snippetMatch =
      keywordParts.some((p) => snippetLower.includes(p)) ||
      snippetLower.includes(keywordLower);

    let score = 0;
    if (titleMatch) score += 50;
    if (snippetMatch) score += 25;
    if (item.snippet.length > 50) score += 5;

    // Time-based scoring
    if (item.published_at) {
      const daysSince = AIService.daysSince(item.published_at);
      if (daysSince < 1)
        score += 15; // Today: +15
      else if (daysSince < 3)
        score += 12; // ≤3 days: +12
      else if (daysSince < 7)
        score += 8; // ≤7 days: +8
      else if (daysSince < 14)
        score += 4; // ≤14 days: +4
      else if (daysSince < 30)
        score += 0; // ≤30 days: neutral
      else score -= 20; // >30 days: penalty
    } else {
      score -= 5; // No date = slight penalty for news content
    }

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
    const isAd = adWords.some(
      (w) => titleLower.includes(w) || snippetLower.includes(w),
    );

    const sourceType: AIAnalysis["type"] =
      item.source === "ArXiv"
        ? "paper"
        : item.source === "GitHub Trending"
          ? "project"
          : item.source === "Bing News" ||
              item.source === "百度资讯" ||
              item.source === "DuckDuckGo"
            ? "news"
            : "discussion";

    return {
      is_relevant: score >= 30 && !isAd,
      is_fake: isAd || score < 20,
      relevance_score: Math.min(score, 100),
      type: sourceType,
      summary: item.snippet.slice(0, 150) || item.title,
      reason: isAd
        ? "疑似广告内容"
        : titleMatch
          ? "关键词匹配"
          : score >= 30
            ? "部分匹配"
            : "相关性不足",
    };
  }

  private static daysSince(dateStr: string): number {
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return 999;
      return (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24);
    } catch {
      return 999;
    }
  }
}
