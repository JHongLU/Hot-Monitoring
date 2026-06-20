import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { useAppStore } from '../store';
import { api } from '../services/api';

export function Dashboard() {
  const { status, discoveries, logs } = useAppStore();
  const [stats, setStats] = useState({ total: 0, realCount: 0, today: 0 });
  const setDiscoveries = useAppStore(s => s.setDiscoveries);

  useEffect(() => {
    api.getDiscoveries(1, 5).then(r => setDiscoveries(r.data)).catch(() => {});
    api.getSettings().then(() => {}).catch(() => {});
    // load stats
    fetch('/api/discoveries/stats').then(r => r.json()).then(setStats).catch(() => {});
  }, []);

  const recent = discoveries.slice(0, 6);
  const activeKeywords = useAppStore.getState().keywords.filter(k => k.enabled).length;

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon="lucide:activity"
          label="状态"
          value={status === 'crawling' ? '收集中' : status === 'error' ? '异常' : '空闲'}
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

      {/* 最新发现 */}
      <div className="surface p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
            最近发现
          </h3>
          {recent.length > 0 && (
            <span className="text-xs font-mono" style={{ color: 'var(--text-tertiary)' }}>
              {recent.length} 条
            </span>
          )}
        </div>

        {recent.length === 0 ? (
          <EmptyState
            icon="lucide:search"
            title="暂无发现"
            description="添加关键词即可自动监控 AI 热点"
          />
        ) : (
          <div className="space-y-1">
            {recent.map(d => (
              <DiscoveryRow key={d.id} discovery={d} />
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
    <div className="surface p-4 flex items-center gap-3 group cursor-default relative overflow-hidden transition-all duration-300">
      {/* Hover glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: `radial-gradient(600px circle at 50% 50%, ${accent}08, transparent 40%)` }}
      />
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 relative z-10 transition-all duration-300 group-hover:scale-110"
        style={{ background: `${accent}15`, color: accent }}
      >
        <Icon icon={icon} className="w-[18px] h-[18px]" />
      </div>
      <div className="min-w-0 relative z-10">
        <div className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>
          {label}
        </div>
        <div
          className="text-lg font-semibold font-mono tabular-nums truncate transition-all duration-300 group-hover:translate-x-0.5"
          style={{ color: 'var(--text-primary)' }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function DiscoveryRow({ discovery }: { discovery: any }) {
  return (
    <a
      href={discovery.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 px-3 py-2.5 rounded-md surface-hover transition-all duration-200 group relative overflow-hidden"
    >
      {/* Subtle left border on hover */}
      <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-accent scale-y-0 group-hover:scale-y-100 transition-transform duration-200 origin-center rounded-r" style={{ background: 'var(--accent)' }} />
      <span
        className="source-badge flex-shrink-0 text-[10px]"
        style={{ background: 'var(--accent-subtle)', color: 'var(--accent)' }}
      >
        {discovery.source}
      </span>
      <span className="flex-1 text-sm truncate group-hover:text-white transition-colors" style={{ color: 'var(--text-primary)' }}>
        {discovery.title}
      </span>
      <span
        className="text-xs font-mono flex-shrink-0 tabular-nums font-medium"
        style={{
          color: discovery.relevance_score >= 70 ? 'var(--success)' :
                 discovery.relevance_score >= 40 ? 'var(--warning)' : 'var(--text-tertiary)',
        }}
      >
        {discovery.relevance_score}%
      </span>
    </a>
  );
}

function EmptyState({ icon, title, description }: {
  icon: string; title: string; description: string;
}) {
  return (
    <div className="text-center py-12">
      <Icon icon={icon} className="w-8 h-8 mx-auto mb-3" style={{ color: 'var(--text-tertiary)' }} />
      <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>{title}</p>
      <p className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>{description}</p>
    </div>
  );
}
