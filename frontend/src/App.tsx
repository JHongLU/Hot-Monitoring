import { useEffect } from "react";
import { useAppStore } from "./store";
import { TopNav } from "./components/TopNav";
import { Dashboard } from "./components/Dashboard";
import { KeywordMonitor } from "./components/KeywordMonitor";
import { HotTopics } from "./components/HotTopics";
import { Settings } from "./components/Settings";
import { NotificationToast } from "./components/NotificationToast";
import { BackgroundGrid } from "./components/BackgroundGrid";

export default function App() {
  const { theme, activeTab } = useAppStore();

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <div
      className="min-h-screen relative"
      style={{ background: "var(--bg-root)" }}
    >
      {/* Ambient light blobs */}
      <div
        className="ambient"
        style={{
          width: 600,
          height: 600,
          background: "var(--accent-glow)",
          top: "-10%",
          right: "-5%",
        }}
      />
      <div
        className="ambient"
        style={{
          width: 400,
          height: 400,
          background: "var(--accent-glow)",
          bottom: "-5%",
          left: "10%",
          opacity: 0.06,
        }}
      />
      <BackgroundGrid />
      <div className="relative z-10">
        <TopNav />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-12">
          <div className="animate-fade-up">
            {activeTab === "dashboard" && <Dashboard />}
            {activeTab === "keywords" && <KeywordMonitor />}
            {activeTab === "discoveries" && <HotTopics />}
            {activeTab === "settings" && <Settings />}
          </div>
        </main>
      </div>
      <NotificationToast />
    </div>
  );
}
