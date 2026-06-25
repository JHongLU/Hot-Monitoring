import { useState, useEffect } from "react";
import { Icon } from "@iconify/react";
import { useAppStore } from "../store";
import { api } from "../services/api";

export function KeywordMonitor() {
  const { keywords, addKeyword, removeKeyword, toggleKeyword } = useAppStore();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    api
      .getKeywords()
      .then(useAppStore.getState().setKeywords)
      .catch(() => {});
  }, []);

  const handleAdd = async () => {
    const val = input.trim();
    if (!val) return;
    setLoading(true);
    setAdded(false);
    // Optimistic: clear input immediately
    setInput("");
    try {
      const kw = await api.addKeyword(val, "");
      addKeyword(kw);
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    } catch {
      // Restore input on failure
      setInput(val);
    }
    setLoading(false);
  };

  const handleDelete = async (id: number) => {
    await api.deleteKeyword(id);
    removeKeyword(id);
  };

  const handleToggle = async (id: number, enabled: boolean) => {
    await api.toggleKeyword(id, !enabled);
    toggleKeyword(id);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Input */}
      <div className="glass p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="输入要监控的关键词…"
            className="flex-1 bg-transparent border rounded-md px-3 py-2 text-sm outline-none font-mono"
            style={{
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
            }}
          />
          <button
            onClick={handleAdd}
            disabled={loading || !input.trim()}
            className="px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-1.5 disabled:opacity-40 min-w-[72px] justify-center"
            style={{
              background: added ? "var(--success)" : "var(--accent-subtle)",
              color: added ? "#fff" : "var(--accent)",
            }}
          >
            <Icon
              icon={
                added
                  ? "lucide:check"
                  : loading
                    ? "lucide:loader-2"
                    : "lucide:plus"
              }
              className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline">
              {added ? "已添加" : loading ? "添加中" : "添加"}
            </span>
          </button>
        </div>
      </div>

      {/* List */}
      <div className="glass">
        <div
          className="px-4 py-3 border-b flex items-center justify-between"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-tertiary)" }}
          >
            监控列表 · {keywords.length}
          </span>
        </div>

        {keywords.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              暂无关键词
            </p>
            <p
              className="text-xs mt-1"
              style={{ color: "var(--text-tertiary)" }}
            >
              添加关键词开始监控
            </p>
          </div>
        ) : (
          <div>
            {keywords.map((kw) => (
              <div
                key={kw.id}
                className="flex items-center gap-3 px-4 py-2.5 border-b last:border-0 transition-colors hover:bg-white/[0.02]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <button
                  onClick={() => handleToggle(kw.id, !!kw.enabled)}
                  className="w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors"
                  style={{
                    borderColor: kw.enabled
                      ? "var(--accent)"
                      : "var(--border-default)",
                    background: kw.enabled ? "var(--accent)" : "transparent",
                  }}
                >
                  {kw.enabled === 1 ? (
                    <Icon
                      icon="lucide:check"
                      className="w-2.5 h-2.5 text-white"
                    />
                  ) : null}
                </button>
                <span
                  className="flex-1 text-sm font-mono truncate"
                  style={{
                    color: kw.enabled
                      ? "var(--text-primary)"
                      : "var(--text-tertiary)",
                    textDecoration: kw.enabled ? "none" : "line-through",
                  }}
                >
                  {kw.keyword}
                </span>
                <button
                  onClick={() => handleDelete(kw.id)}
                  className="opacity-0 group-hover:opacity-100 hover:opacity-100 transition-opacity p-1 rounded hover:bg-white/5"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  <Icon icon="lucide:trash-2" className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
