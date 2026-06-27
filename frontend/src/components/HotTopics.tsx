import { useState, useEffect, useCallback } from "react";
import { Icon } from "@iconify/react";
import { useAppStore } from "../store";

const SOURCES = [
  "all",
  "Hacker News",
  "HN Newest",
  "GitHub Trending",
  "百度资讯",
  "掘金",
  "B站",
  "知乎",
  "Bing News",
  "DuckDuckGo",
];
const SORTS = [
  { id: "discovered_at", label: "发现时间", icon: "lucide:clock" },
  { id: "published_at", label: "发布时间", icon: "lucide:calendar" },
  { id: "relevance_score", label: "相关度", icon: "lucide:target" },
  { id: "hot_score", label: "热度", icon: "lucide:flame" },
];

export function HotTopics() {
  const { discoveries, setDiscoveries, keywords } = useAppStore();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [source, setSource] = useState("all");
  const [sortBy, setSortBy] = useState("discovered_at");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [keywordFilter, setKeywordFilter] = useState("all");

  const fetchDiscoveries = useCallback(
    async (p: number) => {
      const params = new URLSearchParams();
      params.set("page", String(p));
      params.set("limit", "20");
      params.set("sort", sortBy);
      params.set("order", sortOrder);
      if (keywordFilter !== "all") params.set("keyword_id", keywordFilter);
      try {
        const res = await fetch(`/api/discoveries?${params.toString()}`);
        const json = await res.json();
        const filtered =
          source === "all"
            ? json.data
            : json.data.filter((d: any) => d.source === source);
        if (p === 1) setDiscoveries(filtered);
        else {
          const existing = useAppStore.getState().discoveries;
          for (const d of filtered) {
            if (!existing.some((e) => e.id === d.id))
              useAppStore.getState().addDiscovery(d);
          }
        }
        setTotal(json.total || filtered.length);
      } catch {}
    },
    [sortBy, sortOrder, source, keywordFilter],
  );

  useEffect(() => {
    fetchDiscoveries(1);
  }, [fetchDiscoveries]);
  const [expandAll, setExpandAll] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const toggleReason = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };


  const filtered = discoveries;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h2
            className="text-sm font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-secondary)" }}
          >
            发现热点
          </h2>
          <span
            className="text-xs font-mono"
            style={{ color: "var(--text-tertiary)" }}
          >
            共 {total} 条
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {SORTS.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSortBy(s.id);
                  setPage(1);
                }}
                className="px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap flex items-center gap-1"
                style={{
                  color:
                    sortBy === s.id
                      ? "var(--text-primary)"
                      : "var(--text-tertiary)",
                  background:
                    sortBy === s.id ? "var(--accent-subtle)" : "transparent",
                  border:
                    sortBy === s.id
                      ? "1px solid var(--accent)"
                      : "1px solid transparent",
                }}
              >
                <Icon icon={s.icon} className="w-3 h-3" />
                {s.label}
              </button>
            ))}
            <button
              onClick={() => {
                setSortOrder((o) => (o === "desc" ? "asc" : "desc"));
                setPage(1);
              }}
              className="px-1.5 py-1 rounded text-xs hover:bg-white/5"
              style={{ color: "var(--text-tertiary)" }}
            >
              <Icon
                icon={
                  sortOrder === "desc" ? "lucide:arrow-down" : "lucide:arrow-up"
                }
                className="w-3.5 h-3.5"
              />
            </button>
          </div>
          {/* Keyword filter */}
          {keywords.length > 0 && (
            <select
              value={keywordFilter}
              onChange={(e) => {
                setKeywordFilter(e.target.value);
                setPage(1);
              }}
              className="bg-transparent border rounded px-2 py-1 text-[11px] outline-none"
              style={{
                borderColor: "var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <option value="all">关键词 全部</option>
              {keywords.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.keyword}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => {
              setExpandAll(!expandAll);
              setExpandedIds(new Set());
            }}
            className="px-1.5 py-1 rounded text-[10px] font-medium transition-colors flex items-center gap-1"
            style={{
              color: expandAll ? "var(--accent)" : "var(--text-tertiary)",
              background: expandAll ? "var(--accent-subtle)" : "transparent",
            }}
          >
            <Icon
              icon={expandAll ? "lucide:chevrons-up" : "lucide:chevrons-down"}
              className="w-3 h-3"
            />
            {expandAll ? "收起理由" : "展开全部"}
          </button>
        </div>
      </div>

      {/* Source filter */}
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1">
        {SOURCES.map((s) => (
          <button
            key={s}
            onClick={() => setSource(s)}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors"
            style={{
              color:
                source === s ? "var(--text-primary)" : "var(--text-tertiary)",
              background: source === s ? "var(--accent-subtle)" : "transparent",
              border:
                source === s
                  ? "1px solid var(--accent)"
                  : "1px solid transparent",
            }}
          >
            {s === "all" ? "全部" : s}
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="glass text-center py-16">
          <Icon
            icon="lucide:inbox"
            className="w-10 h-10 mx-auto mb-3"
            style={{ color: "var(--text-tertiary)" }}
          />
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            暂无发现
          </p>
          <p className="text-xs mt-1" style={{ color: "var(--text-tertiary)" }}>
            点击「立即扫描」或等待定时爬取
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {filtered.map((d: any, i) => {
            const isExpanded = expandAll || expandedIds.has(d.id);
            const hasReason = d.ai_reason && d.ai_reason.length > 0;
            const hasEngagement =
              (d.likes || 0) +
                (d.comments || 0) +
                (d.views || 0) +
                (d.shares || 0) >
              0;
            const freshnessDays = d.published_at
              ? Math.floor(
                  (Date.now() - new Date(d.published_at).getTime()) / 86400000,
                )
              : null;
            const freshnessColor =
              freshnessDays === 0
                ? "var(--success)"
                : freshnessDays !== null && freshnessDays <= 3
                  ? "var(--warning)"
                  : freshnessDays !== null && freshnessDays <= 7
                    ? "var(--text-tertiary)"
                    : "var(--text-tertiary)";
            const freshnessLabel =
              freshnessDays === 0
                ? "今天"
                : freshnessDays !== null && freshnessDays === 1
                  ? "昨天"
                  : freshnessDays !== null && freshnessDays <= 7
                    ? `${freshnessDays}天前`
                    : null;
            return (
              <div
                key={d.id}
                className="px-4 py-3 row-hover transition-all duration-200 group relative"
                style={{ animation: `fadeUp .25s ease-out ${i * 30}ms both` }}
              >
                <a
                  href={d.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3"
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-semibold flex-shrink-0"
                    style={{
                      background:
                        d.relevance_score >= 90
                          ? "rgba(74,222,128,0.15)"
                          : d.relevance_score >= 70
                            ? "rgba(234,179,8,0.15)"
                            : "rgba(110,118,129,0.1)",
                      color:
                        d.relevance_score >= 90
                          ? "var(--success)"
                          : d.relevance_score >= 70
                            ? "var(--warning)"
                            : "var(--text-tertiary)",
                    }}
                  >
                    {d.relevance_score}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium group-hover:text-white transition-colors leading-snug line-clamp-2">
                      {d.title}
                    </p>
                    {/* Summary */}
                    {d.summary && (
                      <p
                        className="text-xs mt-0.5 leading-relaxed line-clamp-2"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {d.summary}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span
                        className="source-badge"
                        style={{
                          background: "var(--accent-subtle)",
                          color: "var(--accent)",
                        }}
                      >
                        {d.source}
                      </span>
                      {d.content_type && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-px rounded"
                          style={{
                            background:
                              d.content_type === "news"
                                ? "rgba(59,130,246,0.15)"
                                : d.content_type === "project"
                                  ? "rgba(74,222,128,0.15)"
                                  : d.content_type === "paper"
                                    ? "rgba(168,85,247,0.15)"
                                    : "rgba(234,179,8,0.1)",
                            color:
                              d.content_type === "news"
                                ? "#3b82f6"
                                : d.content_type === "project"
                                  ? "#4ade80"
                                  : d.content_type === "paper"
                                    ? "#a855f7"
                                    : "#eab308",
                          }}
                        >
                          {d.content_type === "news"
                            ? "新闻"
                            : d.content_type === "project"
                              ? "项目"
                              : d.content_type === "paper"
                                ? "论文"
                                : "讨论"}
                        </span>
                      )}
                      {d.keyword && (
                        <span
                          className="text-xs font-mono"
                          style={{ color: "var(--text-tertiary)" }}
                        >
                          {d.keyword}
                        </span>
                      )}
                      {d.hot_score != null && (
                        <span
                          className="text-[10px] font-mono flex items-center gap-0.5"
                          style={{ color: "var(--warning)" }}
                        >
                          <Icon icon="lucide:flame" className="w-2.5 h-2.5" />
                          {d.hot_score}
                        </span>
                      )}
                      {freshnessLabel && (
                        <span
                          className="text-[10px] font-mono flex items-center gap-1"
                          style={{ color: freshnessColor }}
                        >
                          <span
                            className="inline-block w-1.5 h-1.5 rounded-full"
                            style={{
                              background: freshnessColor,
                              animation:
                                freshnessDays === 0
                                  ? "pulse 2s infinite"
                                  : "none",
                            }}
                          />
                          {freshnessLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className="text-[10px] font-mono flex-shrink-0 mt-0.5"
                    style={{ color: "var(--text-tertiary)" }}
                  >
                    {new Date(d.discovered_at).toLocaleDateString("zh-CN", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </a>
                {/* Bottom row: reason toggle + engagement */}
                <div className="flex items-center justify-between mt-1.5 ml-12 flex-wrap gap-x-3 gap-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {hasReason && (
                      <button
                        onClick={() => toggleReason(d.id)}
                        className="text-[10px] flex items-center gap-1 transition-colors hover:opacity-80"
                        style={{
                          color: isExpanded
                            ? "var(--accent)"
                            : "var(--text-tertiary)",
                        }}
                      >
                        <Icon
                          icon={
                            isExpanded
                              ? "lucide:chevron-up"
                              : "lucide:chevron-down"
                          }
                          className="w-3 h-3"
                        />
                        AI 分析
                      </button>
                    )}
                  </div>
                  {hasEngagement && (
                    <div
                      className="flex items-center gap-3 text-[10px] font-mono"
                      style={{ color: "var(--text-tertiary)" }}
                    >
                      {d.views > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Icon icon="lucide:eye" className="w-3 h-3" />
                          {d.views >= 10000
                            ? (d.views / 10000).toFixed(1) + "万"
                            : d.views >= 1000
                              ? (d.views / 1000).toFixed(1) + "k"
                              : d.views}
                        </span>
                      )}
                      {d.comments > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Icon
                            icon="lucide:message-circle"
                            className="w-3 h-3"
                          />
                          {d.comments >= 10000
                            ? (d.comments / 10000).toFixed(1) + "万"
                            : d.comments >= 1000
                              ? (d.comments / 1000).toFixed(1) + "k"
                              : d.comments}
                        </span>
                      )}
                      {d.likes > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Icon icon="lucide:heart" className="w-3 h-3" />
                          {d.likes >= 10000
                            ? (d.likes / 10000).toFixed(1) + "万"
                            : d.likes >= 1000
                              ? (d.likes / 1000).toFixed(1) + "k"
                              : d.likes}
                        </span>
                      )}
                      {d.shares > 0 && (
                        <span className="flex items-center gap-0.5">
                          <Icon icon="lucide:share-2" className="w-3 h-3" />
                          {d.shares >= 10000
                            ? (d.shares / 10000).toFixed(1) + "万"
                            : d.shares >= 1000
                              ? (d.shares / 1000).toFixed(1) + "k"
                              : d.shares}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {isExpanded && hasReason && (
                  <div
                    className="mt-1.5 ml-12 p-2 rounded text-[11px] leading-relaxed"
                    style={{
                      background: "var(--accent-subtle)",
                      color: "var(--text-secondary)",
                      borderLeft: "2px solid var(--accent)",
                    }}
                  >
                    {d.ai_reason}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {total > 20 && (
        <div className="flex justify-center gap-2 pt-2">
          <button
            onClick={() => {
              const p = Math.max(1, page - 1);
              setPage(p);
              fetchDiscoveries(p);
            }}
            disabled={page <= 1}
            className="surface px-3 py-1.5 rounded text-xs disabled:opacity-30"
          >
            上一页
          </button>
          <span
            className="surface px-3 py-1.5 rounded text-xs font-mono"
            style={{ color: "var(--text-tertiary)" }}
          >
            {page} / {Math.ceil(total / 20)}
          </span>
          <button
            onClick={() => {
              const p = page + 1;
              setPage(p);
              fetchDiscoveries(p);
            }}
            disabled={page * 20 >= total}
            className="surface px-3 py-1.5 rounded text-xs disabled:opacity-30"
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
