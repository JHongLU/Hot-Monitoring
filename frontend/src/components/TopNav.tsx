import { Icon } from "@iconify/react";
import { useAppStore } from "../store";
import { api } from "../services/api";

const tabs = [
  { id: "dashboard" as const, label: "概览", icon: "lucide:layout-dashboard" },
  { id: "keywords" as const, label: "关键词", icon: "lucide:target" },
  { id: "discoveries" as const, label: "发现", icon: "lucide:flame" },
  { id: "settings" as const, label: "设置", icon: "lucide:settings" },
];

export function TopNav() {
  const {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    status,
    setStatus,
    addLog,
  } = useAppStore();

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

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 border-b h-14 flex items-center px-4 sm:px-6 backdrop-blur-sm"
      style={{
        background: "var(--bg-glass)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        borderColor: "var(--border-default)",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5 mr-8 flex-shrink-0">
        <div
          className="w-7 h-7 rounded-md flex items-center justify-center text-sm font-bold relative overflow-hidden"
          style={{ background: "var(--accent)", color: "#fff" }}
        >
          <span className="relative z-10">H</span>
          <div
            className="absolute inset-0 opacity-30"
            style={{
              background:
                "linear-gradient(135deg, transparent 40%, rgba(255,255,255,0.4) 50%, transparent 60%)",
              animation: "logoShine 3s ease-in-out infinite",
            }}
          />
        </div>
        <span
          className="font-semibold text-sm tracking-tight hidden sm:inline"
          style={{ color: "var(--text-primary)" }}
        >
          Hot-Monitor
        </span>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-0.5 flex-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap
              ${activeTab === t.id ? "text-white" : "hover:text-white"}`}
            style={{
              color:
                activeTab === t.id
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
              background:
                activeTab === t.id ? "var(--accent-subtle)" : "transparent",
            }}
          >
            <Icon icon={t.icon} className="w-4 h-4" />
            <span className="hidden sm:inline">{t.label}</span>
            {activeTab === t.id && (
              <span
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full"
                style={{
                  background: "var(--accent)",
                  boxShadow: "0 0 8px var(--accent)",
                }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <span
          className="w-2 h-2 rounded-full flex-shrink-0 relative"
          title={
            status === "crawling"
              ? "监控中"
              : status === "error"
                ? "异常"
                : "空闲"
          }
          style={{
            background:
              status === "crawling"
                ? "var(--warning)"
                : status === "error"
                  ? "var(--danger)"
                  : "var(--success)",
            animation:
              status === "crawling"
                ? "pulse 1.5s ease-in-out infinite"
                : "none",
            boxShadow:
              status === "crawling"
                ? "0 0 6px var(--warning)"
                : "0 0 4px var(--success)",
          }}
        />
        <button
          onClick={handleTrigger}
          disabled={status === "crawling"}
          className="px-3 py-1.5 rounded-md text-sm font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
          style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}
          title="立即扫描获取最新热点"
        >
          <Icon icon="lucide:search" className="w-4 h-4" />
          <span className="hidden sm:inline">扫描</span>
        </button>
        <button
          onClick={toggleTheme}
          className="p-1.5 rounded-md transition-colors hover:bg-white/5"
          title={theme === "dark" ? "切换白天模式" : "切换暗夜模式"}
        >
          <Icon
            icon={theme === "dark" ? "lucide:sun" : "lucide:moon"}
            className="w-4 h-4"
            style={{ color: "var(--text-secondary)" }}
          />
        </button>
      </div>
    </nav>
  );
}
