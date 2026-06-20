import { useEffect } from "react";
import { useAppStore } from "../store";
import { api } from "../services/api";

export function Dashboard() {
  const { status, logs, discoveries } = useAppStore();

  useEffect(() => {
    api
      .getDiscoveries(1, 5)
      .then((res) => {
        useAppStore.getState().setDiscoveries(res.data);
      })
      .catch(() => {});
  }, []);

  const recentDiscoveries = discoveries.slice(0, 5);
  const realCount = discoveries.filter((d) => !d.is_fake).length;

  const stats = [
    {
      label: "监控状态",
      value:
        status === "crawling"
          ? "收集中…"
          : status === "error"
            ? "异常"
            : "正常",
      icon: "📡",
      color: "var(--accent-cyan)",
    },
    {
      label: "已发现热点",
      value: realCount,
      icon: "🔥",
      color: "var(--accent-pink)",
    },
    {
      label: "活跃关键词",
      value: useAppStore.getState().keywords.filter((k) => k.enabled).length,
      icon: "🎯",
      color: "var(--accent-purple)",
    },
    {
      label: "日志条目",
      value: logs.length,
      icon: "📋",
      color: "var(--accent-green)",
    },
  ];

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold neon-text">📊 仪表盘</h2>
        <span
          className={`px-3 py-1 rounded-full text-xs font-mono ${
            status === "crawling"
              ? "bg-yellow-500/20 text-yellow-400 animate-pulse"
              : status === "error"
                ? "bg-red-500/20 text-red-400"
                : "bg-green-500/20 text-green-400"
          }`}
        >
          {status === "crawling"
            ? "● 监控中"
            : status === "error"
              ? "■ 异常"
              : "● 就绪"}
        </span>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="glass-card p-5 hover:scale-[1.02] transition-transform"
          >
            <div className="text-2xl mb-2">{s.icon}</div>
            <div
              className="text-2xl font-bold font-mono"
              style={{ color: s.color }}
            >
              {s.value}
            </div>
            <div
              className="text-xs mt-1"
              style={{ color: "var(--text-secondary)" }}
            >
              {s.label}
            </div>
          </div>
        ))}
      </div>

      {/* Recent discoveries */}
      <div className="glass-card p-5">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>🔥</span> 最新发现
        </h3>
        {recentDiscoveries.length === 0 ? (
          <div
            className="text-center py-8"
            style={{ color: "var(--text-secondary)" }}
          >
            <div className="text-4xl mb-3">🔍</div>
            <p>暂无发现，等待监控任务执行…</p>
            <p className="text-xs mt-2">添加关键词后系统将自动爬取</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recentDiscoveries.map((d) => (
              <a
                key={d.id}
                href={d.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors group"
              >
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-mono whitespace-nowrap mt-0.5"
                  style={{
                    background:
                      d.source === "Hacker News"
                        ? "rgba(255,102,0,0.2)"
                        : d.source === "GitHub Trending"
                          ? "rgba(139,92,246,0.2)"
                          : d.source === "Reddit"
                            ? "rgba(255,69,0,0.2)"
                            : "rgba(0,240,255,0.15)",
                    color: "var(--accent-cyan)",
                  }}
                >
                  {d.source}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate group-hover:text-cyan-400 transition-colors">
                    {d.title}
                  </p>
                  <p
                    className="text-xs mt-1 truncate"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {d.summary}
                  </p>
                </div>
                <span
                  className="text-xs font-mono whitespace-nowrap"
                  style={{ color: "var(--accent-green)" }}
                >
                  {d.relevance_score}%
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
