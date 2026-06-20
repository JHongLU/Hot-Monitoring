import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "../store";
import { api } from "../services/api";

export function HotTopics() {
  const { discoveries, setDiscoveries, addDiscovery, addLog, setStatus } =
    useAppStore();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(false);

  const fetchDiscoveries = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const res = await api.getDiscoveries(p, 20);
        if (p === 1) setDiscoveries(res.data);
        else res.data.forEach((d) => addDiscovery(d));
        setTotal(res.total);
      } catch {
        /* ignore */
      }
      setLoading(false);
    },
    [setDiscoveries, addDiscovery],
  );

  useEffect(() => {
    fetchDiscoveries(1);
  }, [fetchDiscoveries]);

  const handleTrigger = async () => {
    setStatus("crawling");
    addLog({
      id: 0,
      message: "手动触发监控…",
      level: "info",
      timestamp: new Date().toISOString(),
    });
    try {
      await api.triggerMonitor();
    } catch (e: unknown) {
      addLog({
        id: 0,
        message: `触发失败: ${e instanceof Error ? e.message : "Unknown"}`,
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
    <div className="animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold neon-text">🔥 热点发现</h2>
        <button
          onClick={handleTrigger}
          className="px-5 py-2.5 rounded-xl font-medium transition-all
            bg-gradient-to-r from-pink-500/20 to-purple-500/20
            hover:from-pink-500/30 hover:to-purple-500/30
            border border-pink-400/20 flex items-center gap-2"
        >
          <span>⚡</span> 立即扫描
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          "all",
          "Hacker News",
          "GitHub Trending",
          "Reddit",
          "ArXiv",
          "Google News",
          "Dev.to",
        ].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-sm whitespace-nowrap transition-all ${
              filter === f
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-400/30"
                : "bg-white/5 border border-white/10 hover:border-cyan-400/20"
            }`}
          >
            {f === "all" ? "全部" : f}
          </button>
        ))}
      </div>

      {/* Discoveries list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass-card p-10 text-center">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-lg" style={{ color: "var(--text-secondary)" }}>
              暂无热点发现
            </p>
            <p
              className="text-sm mt-2"
              style={{ color: "var(--text-secondary)" }}
            >
              点击「⚡ 立即扫描」或等待自动监控
            </p>
          </div>
        ) : (
          filtered.map((d, i) => (
            <a
              key={d.id}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-card p-4 flex gap-4 items-start group hover:border-cyan-400/30 transition-all"
              style={{
                animationDelay: `${i * 50}ms`,
                animation: "fade-in 0.5s ease-out both",
              }}
            >
              {/* Source badge */}
              <span
                className="text-xs px-2.5 py-1 rounded-full font-mono whitespace-nowrap mt-0.5 flex-shrink-0"
                style={{
                  background:
                    d.source === "Hacker News"
                      ? "rgba(255,102,0,0.15)"
                      : d.source === "GitHub Trending"
                        ? "rgba(139,92,246,0.15)"
                        : d.source === "Reddit"
                          ? "rgba(255,69,0,0.15)"
                          : d.source === "ArXiv"
                            ? "rgba(34,211,187,0.15)"
                            : "rgba(0,240,255,0.1)",
                  color:
                    d.source === "ArXiv"
                      ? "var(--accent-green)"
                      : "var(--accent-cyan)",
                }}
              >
                {d.source}
              </span>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold group-hover:text-cyan-400 transition-colors line-clamp-2">
                  {d.title}
                </p>
                <p
                  className="text-sm mt-1.5 line-clamp-2"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {d.summary}
                </p>
                <div className="flex items-center gap-3 mt-2 flex-wrap">
                  {d.keyword && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400">
                      {d.keyword}
                    </span>
                  )}
                  <span
                    className="text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    🕐 {new Date(d.discovered_at).toLocaleString("zh-CN")}
                  </span>
                </div>
              </div>

              {/* Score */}
              <div className="flex-shrink-0 text-center">
                <div
                  className={`text-lg font-bold font-mono ${
                    d.relevance_score >= 80
                      ? "text-green-400"
                      : d.relevance_score >= 50
                        ? "text-yellow-400"
                        : "text-gray-500"
                  }`}
                >
                  {d.relevance_score}
                </div>
                <div
                  className="text-[10px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  相关度
                </div>
              </div>
            </a>
          ))
        )}
      </div>

      {/* Pagination */}
      {total > 20 && (
        <div className="flex justify-center gap-2">
          <button
            onClick={() => {
              const p = Math.max(1, page - 1);
              setPage(p);
              fetchDiscoveries(p);
            }}
            disabled={page <= 1}
            className="glass-card px-4 py-2 rounded-lg text-sm disabled:opacity-30"
          >
            上一页
          </button>
          <span
            className="glass-card px-4 py-2 rounded-lg text-sm"
            style={{ color: "var(--text-secondary)" }}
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
            className="glass-card px-4 py-2 rounded-lg text-sm disabled:opacity-30"
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
