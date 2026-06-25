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
  const [sortOrder, setSortOrder] = useState<"desc"|"asc">("desc");
  const [keywordFilter, setKeywordFilter] = useState("all");
  const [loading, setLoading] = useState(false);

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
    fetch("/api/discoveries/stats").then(r => r.json()).then(setStats).catch(() => {});
    api.getKeywords().then(useAppStore.getState().setKeywords).catch(() => {});
  }, [fetchData]);

  const activeKeywords = keywords.filter(k => k.enabled).length;
  const recent = discoveries.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon="lucide:activity" label="状态"
          value={status==="crawling"?"收集中":status==="error"?"异常":"空闲"}
          accent="var(--success)" />
        <StatCard icon="lucide:flame" label="已发现"
          value={String(stats.realCount || stats.total)} accent="var(--accent)" />
        <StatCard icon="lucide:target" label="关键词"
          value={String(activeKeywords)} accent="var(--warning)" />
        <StatCard icon="lucide:clock" label="今日"
          value={String(stats.today)} accent="var(--text-secondary)" />
      </div>

      {/* 实时热点流 */}
      <div className="glass p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold tracking-wide flex items-center gap-1.5" style={{ color:"var(--text-primary)" }}>
              <Icon icon="lucide:flame" className="w-5 h-5" style={{ color:"#f97316" }} />
              实时热点
            </h3>
            <span className="text-xs font-mono" style={{ color:"var(--text-tertiary)" }}>
              {stats.total} 条
            </span>
          </div>
          <div className="flex items-center gap-2">
            {/* Sort */}
            {SORTS.map(s => (
              <button key={s.id} onClick={() => { setSortBy(s.id); }}
                className="px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap flex items-center gap-1"
                style={{
                  color: sortBy===s.id ? "var(--text-primary)" : "var(--text-tertiary)",
                  background: sortBy===s.id ? "var(--accent-subtle)" : "transparent",
                  border: sortBy===s.id ? "1px solid var(--accent)" : "1px solid transparent",
                }}>
                <Icon icon={s.icon} className="w-3 h-3" />{s.label}
              </button>
            ))}
            <button onClick={() => setSortOrder(o => o==="desc"?"asc":"desc")}
              className="px-1.5 py-1 rounded text-xs hover:bg-white/5" style={{ color:"var(--text-tertiary)" }}>
              <Icon icon={sortOrder==="desc"?"lucide:arrow-down":"lucide:arrow-up"} className="w-3.5 h-3.5" />
            </button>
            {/* Keyword filter */}
            <select value={keywordFilter} onChange={e => setKeywordFilter(e.target.value)}
              className="bg-transparent border rounded px-2 py-1 text-[11px] outline-none"
              style={{ borderColor:"var(--border-default)", color:"var(--text-secondary)" }}>
              <option value="all">全部关键词</option>
              {keywords.map(k => <option key={k.id} value={k.id}>{k.keyword}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <Icon icon="lucide:loader-2" className="w-6 h-6 mx-auto animate-spin" style={{ color:"var(--text-tertiary)" }} />
          </div>
        ) : recent.length === 0 ? (
          <EmptyState icon="lucide:radio" title="暂无热点"
            description="添加关键词后系统将自动爬取 AI 热点并实时展示" />
        ) : (
          <div className="space-y-1">
            {recent.map((d: any, i) => (
              <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer"
                className="flex items-start gap-3 px-3 py-2.5 row-hover transition-all duration-200 group"
                style={{ animation:`fadeUp .25s ease-out ${i*40}ms both` }}>
                {/* Score */}
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-semibold flex-shrink-0"
                  style={{
                    background: d.relevance_score>=70 ? "rgba(74,222,128,0.15)" :
                                d.relevance_score>=40 ? "rgba(234,179,8,0.15)" : "rgba(110,118,129,0.1)",
                    color: d.relevance_score>=70 ? "var(--success)" :
                           d.relevance_score>=40 ? "var(--warning)" : "var(--text-tertiary)"
                  }}>
                  {d.relevance_score}
                </div>
                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium group-hover:text-white transition-colors leading-snug truncate">
                    {d.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="source-badge" style={{ background:"var(--accent-subtle)", color:"var(--accent)" }}>
                      {d.source}
                    </span>
                    {d.keyword && (
                      <span className="text-[11px] font-mono" style={{ color:"var(--text-tertiary)" }}>
                        {d.keyword}
                      </span>
                    )}
                    {d.hot_score != null && (
                      <span className="text-[10px] font-mono flex items-center gap-0.5" style={{ color:"var(--warning)" }}>
                        <Icon icon="lucide:flame" className="w-2.5 h-2.5" />{d.hot_score}
                      </span>
                    )}
                    {d.published_at && (
                      <span className="text-[10px] font-mono" style={{ color:"var(--text-tertiary)" }}>
                        {new Date(d.published_at).toLocaleDateString("zh-CN",{month:"short",day:"numeric"})}
                      </span>
                    )}
                  </div>
                </div>
                {/* Time */}
                <span className="text-[10px] font-mono flex-shrink-0 mt-0.5 whitespace-nowrap" style={{ color:"var(--text-tertiary)" }}>
                  {new Date(d.discovered_at).toLocaleDateString("zh-CN",{month:"short",day:"numeric"})}
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, accent }: {
  icon: string; label: string; value: string; accent: string;
}) {
  return (
    <div className="stat-card p-4 flex items-center gap-3 cursor-default">
      <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background:`${accent}18`, color:accent }}>
        <Icon icon={icon} className="w-[18px] h-[18px]" />
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium uppercase tracking-wider" style={{ color:"var(--text-tertiary)" }}>
          {label}
        </div>
        <div className="text-lg font-semibold font-mono tabular-nums truncate" style={{ color:"var(--text-primary)" }}>
          {value}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ icon, title, description }: {
  icon: string; title: string; description: string;
}) {
  return (
    <div className="text-center py-12">
      <Icon icon={icon} className="w-10 h-10 mx-auto mb-3" style={{ color:"var(--text-tertiary)" }} />
      <p className="text-sm font-medium" style={{ color:"var(--text-secondary)" }}>{title}</p>
      <p className="text-xs mt-1" style={{ color:"var(--text-tertiary)" }}>{description}</p>
    </div>
  );
}
