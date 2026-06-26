export interface Keyword {
  id: number;
  keyword: string;
  category: string;
  enabled: number;
  created_at: string;
}

export interface Engagement {
  likes?: number;
  comments?: number;
  views?: number;
  shares?: number;
}

export interface Discovery {
  id: number;
  keyword_id: number;
  title: string;
  url: string;
  source: string;
  summary: string;
  relevance_score: number;
  is_fake: number;
  published_at: string | null;
  discovered_at: string;
  content_type: string;
  ai_reason: string;
  likes: number;
  comments: number;
  views: number;
  shares: number;
}

export interface CrawlResult {
  title: string;
  url: string;
  source: string;
  snippet: string;
  published_at: string | null;
  engagement?: Engagement;
}

export interface AIAnalysis {
  is_relevant: boolean;
  is_fake: boolean;
  relevance_score: number;
  type?: "news" | "project" | "paper" | "discussion";
  summary: string;
  reason: string;
}

export interface SSEEvent {
  type: "discovery" | "log" | "status";
  data: unknown;
}

export interface AppSettings {
  crawl_interval: number;
  ai_model: string;
}
