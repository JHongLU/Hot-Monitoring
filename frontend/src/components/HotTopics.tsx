import { useState, useEffect, useCallback } from "react";
import { Icon } from "@iconify/react";
import { useAppStore } from "../store";
import { api } from "../services/api";

const SOURCES = [
  "all",
  "Hacker News",
  "HN Newest",
  "ArXiv",
  "GitHub Trending",
  "Bing News",
  "DuckDuckGo",
  "百度资讯",
];

export function HotTopics() {
  const { discoveries, setDiscoveries, addDiscovery, addLog, setStatus } =
    useAppStore();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);

  const fetchDiscoveries = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const res = await api.getDiscoveries(p, 20);
      if (p === 1) setDiscoveries(res.data);
      else res.data.forEach((d) => addDiscovery(d));
      setTotal(res.total);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDiscoveries(1);
  }, [fetchDiscoveries]);

  const handleTrigger = async () => {
    setStatus("crawling");
    addLog({
      id: 0,
      message: "手动触发扫描",
      level: "info",
      timestamp: new Date().toISOString(),
    });
    try {
      await api.triggerMonitor();
    } catch (e: any) {
      addLog({
        id: 0,
        message: `扫描失败: ${e.message}`,
        level: "error",
        timestamp: new Date().toISOString(),
      });
    }
  };

  const filtered =
    filter === "all"
      ? discoveries
      : discoveries.filter((d) => d.source === filter);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
        <button
          onClick={handleTrigger}
          className="px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 relative overflow-hidden"
          style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}
        >
          {/* Pulse ring */}
          <span
            className="absolute inset-0 rounded-md opacity-0 hover:opacity-100 transition-opacity"
            style={{
              boxShadow: "0 0 12px var(--accent)",
              animation: "pulse 2s ease-in-out infinite",
            }}
          />
          <Icon icon="lucide:scan" className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">立即扫描</span>
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {SOURCES.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className="relative px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all"
            style={{
              color:
                filter === s ? "var(--text-primary)" : "var(--text-secondary)",
              background: filter === s ? "var(--accent-subtle)" : "transparent",
              border:
                filter === s
                  ? "1px solid var(--accent)"
                  : "1px solid transparent",
            }}
          >
            {s === "all" ? "全部" : s}
            {filter === s && (
              <span
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 rounded-full"
                style={{
                  background: "var(--accent)",
                  boxShadow: "0 0 6px var(--accent)",
                }}
              />
            )}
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
          {filtered.map((d, i) => (
            <a
              key={d.id}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-3 px-4 py-3 row-hover transition-all duration-200 group relative"
              style={{
                animationDelay: `${i * 40}ms`,
                animation: "fadeUp .3s ease-out both",
              }}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-semibold flex-shrink-0"
                style={{
                  background:
                    d.relevance_score >= 70
                      ? "rgba(63,185,80,0.15)"
                      : d.relevance_score >= 40
                        ? "rgba(210,153,34,0.15)"
                        : "rgba(110,118,129,0.1)",
                  color:
                    d.relevance_score >= 70
                      ? "var(--success)"
                      : d.relevance_score >= 40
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
                  {d.keyword && (
                    <span
                      className="text-xs font-mono"
                      style={{ color: "var(--text-tertiary)" }}
                    >
                      {d.keyword}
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
          ))}
        </div>
      )}

      {/* Pagination */}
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
