import { useEffect, useState, useCallback } from "react";
import { Icon } from "@iconify/react";
import { useAppStore } from "../store";
import { api } from "../services/api";

const SORTS = [
  { id: "discovered_at", label: "发现时间", icon: "lucide:clock" },
  { id: "hot_score", label: "热度", icon: "lucide:flame" },
  { id: "relevance_score", label: "相关度", icon: "lucide:target" },
];

export function Dashboard() {
  const { status, discoveries, setDiscoveries, keywords } = useAppStore();
  const [stats, setStats] = useState({ total: 0, realCount: 0, today: 0 });
  const [sortBy, setSortBy] = useState("discovered_at");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [keywordFilter, setKeywordFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [expandAll, setExpandAll] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const toggleReason = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("page", "1");
    params.set("limit", "12");
    params.set("sort", sortBy);
    params.set("order", sortOrder);
    if (keywordFilter !== "all") params.set("keyword_id", keywordFilter);
    try {
      const res = await fetch(`/api/discoveries?${params.toString()}`);
      const json = await res.json();
      setDiscoveries(json.data || []);
    } catch {}
    setLoading(false);
  }, [sortBy, sortOrder, keywordFilter]);

  useEffect(() => {
    fetchData();
    fetch("/api/discoveries/stats")
      .then((r) => r.json())
      .then(setStats)
      .catch(() => {});
    api
      .getKeywords()
      .then(useAppStore.getState().setKeywords)
      .catch(() => {});
  }, [fetchData]);

  const activeKeywords = keywords.filter((k) => k.enabled).length;
  const recent = discoveries.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          icon="lucide:activity"
          label="状态"
          value={
            status === "crawling"
              ? "收集中"
              : status === "error"
                ? "异常"
                : "空闲"
          }
          accent="var(--success)"
        />
        <StatCard
          icon="lucide:flame"
          label="已发现"
          value={String(stats.realCount || stats.total)}
          accent="var(--accent)"
        />
        <StatCard
          icon="lucide:target"
          label="关键词"
          value={String(activeKeywords)}
          accent="var(--warning)"
        />
        <StatCard
          icon="lucide:clock"
          label="今日"
          value={String(stats.today)}
          accent="var(--text-secondary)"
        />
      </div>

      {/* 实时热点流 */}
      <div className="glass p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h3
              className="text-base font-bold tracking-wide flex items-center gap-1.5"
              style={{ color: "var(--text-primary)" }}
            >
              <Icon
                icon="lucide:flame"
                className="w-5 h-5"
                style={{ color: "#f97316" }}
              />
              实时热点
            </h3>
            <span
              className="text-xs font-mono"
              style={{ color: "var(--text-tertiary)" }}
            >
              {stats.total} 条
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Sort */}
            {SORTS.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSortBy(s.id);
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
              onClick={() =>
                setSortOrder((o) => (o === "desc" ? "asc" : "desc"))
              }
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
            {/* Keyword filter */}
            <select
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value)}
              className="bg-transparent border rounded px-2 py-1 text-[11px] outline-none"
              style={{
                borderColor: "var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <option value="all">全部关键词</option>
              {keywords.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.keyword}
                </option>
              ))}
            </select>
            {/* Expand all reasons */}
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

        {loading ? (
          <div className="text-center py-12">
            <Icon
              icon="lucide:loader-2"
              className="w-6 h-6 mx-auto animate-spin"
              style={{ color: "var(--text-tertiary)" }}
            />
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon="lucide:radio"
            title="暂无热点"
            description="添加关键词后系统将自动爬取 AI 热点并实时展示"
          />
        ) : (
          <div className="space-y-1">
            {recent.map((d: any, i) => {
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
                    (Date.now() - new Date(d.published_at).getTime()) /
                      86400000,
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
                  className="px-3 py-2.5 row-hover transition-all duration-200 group"
                  style={{ animation: `fadeUp .25s ease-out ${i * 40}ms both` }}
                >
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-3"
                  >
                    {/* Score */}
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
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium group-hover:text-white transition-colors leading-snug truncate">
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
                      {/* Tags row */}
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
                            className="text-[11px] font-mono"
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
                        {/* Freshness */}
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
                    {/* Time */}
                    <span
                      className="text-[10px] font-mono flex-shrink-0 mt-0.5 whitespace-nowrap"
                      style={{ color: "var(--text-tertiary)" }}
                    >
                      {new Date(d.discovered_at).toLocaleDateString("zh-CN", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </a>

                  {/* Reason + Engagement row (below card) */}
                  <div className="flex items-center justify-between mt-1.5 ml-12 flex-wrap gap-x-3 gap-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* AI Reason - toggle */}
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
                    {/* Engagement */}
                    {hasEngagement && (
                      <div
                        className="flex items-center gap-3 text-[10px] font-mono"
                        style={{ color: "var(--text-tertiary)" }}
                      >
                        {d.views > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Icon icon="lucide:eye" className="w-3 h-3" />
                            {fmtNum(d.views)}
                          </span>
                        )}
                        {d.comments > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Icon
                              icon="lucide:message-circle"
                              className="w-3 h-3"
                            />
                            {fmtNum(d.comments)}
                          </span>
                        )}
                        {d.likes > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Icon icon="lucide:heart" className="w-3 h-3" />
                            {fmtNum(d.likes)}
                          </span>
                        )}
                        {d.shares > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Icon icon="lucide:share-2" className="w-3 h-3" />
                            {fmtNum(d.shares)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {/* Expanded reason */}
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
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="stat-card p-4 flex items-center gap-3 cursor-default">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: `${accent}18`, color: accent }}
      >
        <Icon icon={icon} className="w-[18px] h-[18px]" />
      </div>
      <div className="min-w-0">
        <div
          className="text-xs font-medium uppercase tracking-wider"
          style={{ color: "var(--text-tertiary)" }}
        >
          {label}
        </div>
        <div
          className="text-lg font-semibold font-mono tabular-nums truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function fmtNum(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1) + "万";
  if (n >= 1000) return (n / 1000).toFixed(1) + "k";
  return String(n);
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <div className="text-center py-12">
      <Icon
        icon={icon}
        className="w-10 h-10 mx-auto mb-3"
        style={{ color: "var(--text-tertiary)" }}
      />
      <p
        className="text-sm font-medium"
        style={{ color: "var(--text-secondary)" }}
      >
        {title}
      </p>
      <p className="text-xs mt-1" style={{ color: "var(--text-tertiary)" }}>
        {description}
      </p>
    </div>
  );
}
