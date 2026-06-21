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
    if (!API_KEY) {
      if (!AIService.warnOnce) {
        console.warn("[AI] No API key configured, using heuristic analysis");
        AIService.warnOnce = true;
      }
      return AIService.heuristicAnalysis(keyword, item);
    }

    const prompt = `你是一个信息真实性分析专家。请分析以下内容是否是关于"${keyword}"的真实热点。

标题：${item.title}
摘要：${item.snippet}
来源：${item.source}
链接：${item.url}

判断标准：
1. 内容是否真正与关键词相关（非标题党、非蹭热度）
2. 是否为实质性更新/事件（非营销软文、非广告）
3. 来源是否可信
4. 是否有时效性（近期发布）
5. 分类内容类型: "news"(媒体报道/官方公告) / "project"(开源项目/工具) / "paper"(学术论文) / "discussion"(社区讨论)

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
                "你是一个信息分析助手。请仅返回 JSON 格式结果，不要包含 markdown 代码块。",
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
        return JSON.parse(cleanContent) as AIAnalysis;
      } catch {
        // Try to extract JSON from text
        const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]) as AIAnalysis;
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
    if (snippetMatch) score += 30;
    if (item.snippet.length > 30) score += 10;
    if (item.published_at) score += 10; // Has publication date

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
      item.source === "ArXiv" ? "paper" :
      item.source === "GitHub Trending" ? "project" :
      item.source === "Bing News" || item.source === "百度资讯" || item.source === "DuckDuckGo" ? "news" :
      "discussion";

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
}
