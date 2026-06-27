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
    const prompt = `你是一个信息相关性分析专家。当前日期是 ${now}。请严格分析以下内容是否与关键词"${keyword}"实质相关。

标题：${item.title}
摘要：${item.snippet}
来源：${item.source}
链接：${item.url}
发布时间：${item.published_at || "未知"}

=== 核心规则（必须遵守） ===

【相关性判断 —— 最重要！】
- 关键词由多个词组成时（如"Claude Sonnet 4.6"），内容必须实际涉及该关键词所指的具体事物，而非仅匹配其中某个泛化词（如仅出现"Claude"）
- 标题党：标题含有关键词但正文完全不讨论该关键词 → 标记为不相关
- 蹭热度：只是顺便提了一嘴、列表项、标签中出现 → 标记为不相关
- 只有一个词出现在标题但内容与关键词整体无关 → 不相关

【评分标准（0-100）】
- 90-100：内容核心就是讨论/评测/分析该关键词
- 60-89：关键词是主要内容之一，有实质性讨论
- 30-59：提及但不深入，关键词只是背景信息或一笔带过
- 0-29：无关、仅标题蹭热度、或关键词完全不是讨论重点

【时效性】
- 新闻类内容超过30天 → 降为不相关
- 讨论/项目类内容超过60天 → 降为不相关
- 论文类超过365天 → 可保留

【分类】
- "news"(媒体报道) / "project"(开源项目/工具) / "paper"(学术论文) / "discussion"(社区讨论)

请严格以 JSON 格式返回（不要包含 markdown 代码块标记）：
{"is_relevant": true/false, "is_fake": true/false, "relevance_score": 0-100, "type": "news|project|paper|discussion", "summary": "15字以内说明该内容与关键词的具体关联点", "reason": "1-2句话：关联点在哪，若不相关说明原因"}`;

    try {
      const response = await axios.post(
        OPENROUTER_URL,
        {
          model: MODEL,
          messages: [
            {
              role: "system",
              content: `你是信息相关性分析专家，当前日期 ${now}。核心任务：判断内容是否与指定关键词实质相关。多词关键词需同时覆盖关键要素，拒绝标题党和蹭热度内容。仅返回 JSON，不含 markdown。`,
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
        // 合并启发式：仅在启发式明确多部分匹配且AI未标记fake时才覆盖
        const keywordParts = keyword
          .toLowerCase()
          .split(/[\s\-_]+/)
          .filter((p: string) => p.length > 1);
        const titlePartsMatched = keywordParts.filter((p: string) =>
          item.title.toLowerCase().includes(p),
        ).length;
        const strongHeuristic =
          heuristic.is_relevant &&
          heuristic.relevance_score > aiResult.relevance_score &&
          titlePartsMatched >= Math.ceil(keywordParts.length / 2) &&
          !aiResult.is_fake;
        if (strongHeuristic) {
          aiResult.is_relevant = true;
          aiResult.is_fake = false;
          aiResult.relevance_score = Math.max(
            aiResult.relevance_score,
            heuristic.relevance_score,
          );
        }
        return aiResult;
      } catch {
        // Try to extract JSON from text
        const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const aiResult = JSON.parse(jsonMatch[0]) as AIAnalysis;
          const kwParts = keyword
            .toLowerCase()
            .split(/[\s\-_]+/)
            .filter((p: string) => p.length > 1);
          const tpm = kwParts.filter((p: string) =>
            item.title.toLowerCase().includes(p),
          ).length;
          if (
            heuristic.is_relevant &&
            heuristic.relevance_score > aiResult.relevance_score &&
            tpm >= Math.ceil(kwParts.length / 2) &&
            !aiResult.is_fake
          ) {
            aiResult.is_relevant = true;
            aiResult.is_fake = false;
            aiResult.relevance_score = Math.max(
              aiResult.relevance_score,
              heuristic.relevance_score,
            );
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
    const totalParts = keywordParts.length;

    // Count how many keyword parts match in title and snippet
    const titlePartsMatched = keywordParts.filter((p) =>
      titleLower.includes(p),
    ).length;
    const snippetPartsMatched = keywordParts.filter((p) =>
      snippetLower.includes(p),
    ).length;
    const titleExactMatch = titleLower.includes(keywordLower);

    // Progressive matching: multi-word keywords need more parts to count
    const minTitleParts =
      totalParts <= 1 ? 1 : totalParts === 2 ? 2 : Math.ceil(totalParts / 2);
    const titleMatch = titlePartsMatched >= minTitleParts || titleExactMatch;
    const snippetMatch = snippetPartsMatched >= minTitleParts;

    let score = 0;
    if (titleMatch) score += 35; // was 50
    if (snippetMatch) score += 15; // was 25
    if (item.snippet.length > 50) score += 5;

    // Time-based scoring
    if (item.published_at) {
      const daysSince = AIService.daysSince(item.published_at);
      if (daysSince < 1) score += 15;
      else if (daysSince < 3) score += 12;
      else if (daysSince < 7) score += 8;
      else if (daysSince < 14) score += 4;
      else if (daysSince < 30) score += 0;
      else score -= 20;
    } else {
      score -= 5;
    }

    // Source credibility boost
    const highTrustSources = ["Hacker News", "HN Newest", "ArXiv"];
    if (highTrustSources.includes(item.source)) score += 5;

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
      is_relevant: score >= 60 && !isAd,
      is_fake: isAd || score < 20,
      relevance_score: Math.min(score, 100),
      type: sourceType,
      summary: item.snippet.slice(0, 150) || item.title,
      reason: isAd
        ? "疑似广告内容"
        : titleMatch
          ? `关键词匹配(${titlePartsMatched}/${totalParts}部分)`
          : score >= 60
            ? "部分匹配"
            : `相关性不足(匹配${titlePartsMatched}/${totalParts}部分)`,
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
