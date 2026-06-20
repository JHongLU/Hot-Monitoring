import type { Keyword, Discovery } from "../store";

const API_BASE = "/api";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`API Error: ${res.status}`);
  return res.json();
}

export const api = {
  getKeywords: () => request<Keyword[]>("/keywords"),
  addKeyword: (keyword: string, category: string) =>
    request<Keyword>("/keywords", {
      method: "POST",
      body: JSON.stringify({ keyword, category }),
    }),
  deleteKeyword: (id: number) =>
    request<{ success: boolean }>(`/keywords/${id}`, { method: "DELETE" }),
  toggleKeyword: (id: number, enabled: boolean) =>
    request<Keyword>(`/keywords/${id}`, {
      method: "PUT",
      body: JSON.stringify({ enabled }),
    }),
  getDiscoveries: (page = 1, limit = 20) =>
    request<{ data: Discovery[]; total: number }>(
      `/discoveries?page=${page}&limit=${limit}`,
    ),
  triggerMonitor: () =>
    request<{ success: boolean; message: string }>("/monitor/trigger", {
      method: "POST",
    }),
  getSettings: () => request<Record<string, string>>("/settings"),
  updateSettings: (settings: Record<string, string>) =>
    request<{ success: boolean }>("/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    }),
};
