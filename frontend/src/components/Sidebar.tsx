import { useAppStore } from "../store";

type TabId = "dashboard" | "keywords" | "discoveries" | "settings";

const navItems: { id: TabId; label: string; icon: string }[] = [
  { id: "dashboard", label: "仪表盘", icon: "📊" },
  { id: "keywords", label: "关键词监控", icon: "🎯" },
  { id: "discoveries", label: "热点发现", icon: "🔥" },
  { id: "settings", label: "设置", icon: "⚙️" },
];

export function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    sidebarOpen,
    toggleSidebar,
    theme,
    toggleTheme,
  } = useAppStore();

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={toggleSidebar}
        className="lg:hidden fixed top-4 left-4 z-50 glass-card p-2 rounded-lg text-xl"
      >
        {sidebarOpen ? "✕" : "☰"}
      </button>

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 h-full z-40 transition-transform duration-300
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 w-64 glass-card rounded-none border-r flex flex-col`}
        style={{
          background: "var(--bg-secondary)",
          borderColor: "var(--border-color)",
        }}
      >
        {/* Logo */}
        <div
          className="p-6 border-b"
          style={{ borderColor: "var(--border-color)" }}
        >
          <h1 className="text-xl font-bold neon-text flex items-center gap-2">
            <span>🔭</span> Mot-Monitor
          </h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-secondary)" }}
          >
            AI 热点实时监控
          </p>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full text-left px-4 py-3 rounded-xl flex items-center gap-3 transition-all duration-200
                ${
                  activeTab === item.id
                    ? "glass-card neon-border font-semibold"
                    : "hover:bg-white/5"
                }`}
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Theme toggle */}
        <div
          className="p-4 border-t"
          style={{ borderColor: "var(--border-color)" }}
        >
          <button
            onClick={toggleTheme}
            className="w-full glass-card px-4 py-3 rounded-xl flex items-center justify-between hover:border-neon-cyan/30 transition-all"
          >
            <span className="flex items-center gap-2">
              <span>{theme === "dark" ? "🌙" : "☀️"}</span>
              <span>{theme === "dark" ? "暗夜模式" : "白天模式"}</span>
            </span>
            <div
              className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${
                theme === "dark" ? "bg-purple-600" : "bg-cyan-400"
              }`}
            >
              <div
                className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all duration-300 ${
                  theme === "dark" ? "left-6" : "left-1"
                }`}
              />
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
