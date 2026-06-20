import { useEffect } from "react";
import { useAppStore } from "./store";
import { Sidebar } from "./components/Sidebar";
import { Dashboard } from "./components/Dashboard";
import { KeywordMonitor } from "./components/KeywordMonitor";
import { HotTopics } from "./components/HotTopics";
import { Settings } from "./components/Settings";
import { NotificationCenter } from "./components/NotificationCenter";
import { ParticlesBg } from "./components/ParticlesBg";

export default function App() {
  const { theme, activeTab } = useAppStore();

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <div className="relative min-h-screen flex">
      <ParticlesBg />
      <Sidebar />
      <main className="flex-1 relative z-10 p-6 ml-0 lg:ml-64 transition-all duration-300">
        <NotificationCenter />
        {activeTab === "dashboard" && <Dashboard />}
        {activeTab === "keywords" && <KeywordMonitor />}
        {activeTab === "discoveries" && <HotTopics />}
        {activeTab === "settings" && <Settings />}
      </main>
    </div>
  );
}
