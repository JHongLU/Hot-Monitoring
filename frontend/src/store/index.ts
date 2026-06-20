import { create } from "zustand";

export interface Keyword {
  id: number;
  keyword: string;
  category: string;
  enabled: number;
  created_at: string;
}

export interface Discovery {
  id: number;
  keyword_id: number;
  keyword?: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  relevance_score: number;
  is_fake: number;
  published_at: string | null;
  discovered_at: string;
}

export interface LogEntry {
  id: number;
  message: string;
  level: "info" | "warn" | "error";
  timestamp: string;
}

interface AppState {
  theme: "dark" | "light";
  keywords: Keyword[];
  discoveries: Discovery[];
  logs: LogEntry[];
  status: "idle" | "crawling" | "error";
  sidebarOpen: boolean;
  activeTab: "dashboard" | "keywords" | "discoveries" | "settings";

  toggleTheme: () => void;
  setKeywords: (keywords: Keyword[]) => void;
  addKeyword: (keyword: Keyword) => void;
  removeKeyword: (id: number) => void;
  toggleKeyword: (id: number) => void;
  setDiscoveries: (discoveries: Discovery[]) => void;
  addDiscovery: (discovery: Discovery) => void;
  addLog: (entry: LogEntry) => void;
  setStatus: (status: "idle" | "crawling" | "error") => void;
  toggleSidebar: () => void;
  setActiveTab: (
    tab: "dashboard" | "keywords" | "discoveries" | "settings",
  ) => void;
}

let logIdCounter = 0;

export const useAppStore = create<AppState>((set) => ({
  theme: "dark",
  keywords: [],
  discoveries: [],
  logs: [],
  status: "idle",
  sidebarOpen: true,
  activeTab: "dashboard",

  toggleTheme: () =>
    set((s) => {
      const newTheme = s.theme === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("light", newTheme === "light");
      document.documentElement.classList.toggle("dark", newTheme === "dark");
      return { theme: newTheme };
    }),

  setKeywords: (keywords) => set({ keywords }),
  addKeyword: (keyword) => set((s) => ({ keywords: [keyword, ...s.keywords] })),
  removeKeyword: (id) =>
    set((s) => ({ keywords: s.keywords.filter((k) => k.id !== id) })),
  toggleKeyword: (id) =>
    set((s) => ({
      keywords: s.keywords.map((k) =>
        k.id === id ? { ...k, enabled: k.enabled ? 0 : 1 } : k,
      ),
    })),

  setDiscoveries: (discoveries) => set({ discoveries }),
  addDiscovery: (discovery) =>
    set((s) => ({
      discoveries: [discovery, ...s.discoveries].slice(0, 200),
    })),

  addLog: (entry) =>
    set((s) => ({
      logs: [{ ...entry, id: ++logIdCounter }, ...s.logs].slice(0, 100),
    })),

  setStatus: (status) => set({ status }),

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setActiveTab: (activeTab) => set({ activeTab }),
}));
