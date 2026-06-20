import { useState, useEffect } from "react";
import { useAppStore } from "../store";
import { api } from "../services/api";

export function KeywordMonitor() {
  const { keywords, addKeyword, removeKeyword, toggleKeyword } = useAppStore();
  const [input, setInput] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .getKeywords()
      .then(useAppStore.getState().setKeywords)
      .catch(() => {});
  }, []);

  const handleAdd = async () => {
    if (!input.trim()) return;
    setLoading(true);
    try {
      const kw = await api.addKeyword(input.trim(), category.trim());
      addKeyword(kw);
      setInput("");
      setCategory("");
    } catch (e) {
      console.error(e);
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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleAdd();
  };

  // Quick categories
  const quickCategories = [
    "AI大模型",
    "AI编程",
    "开源项目",
    "科技新闻",
    "学术论文",
  ];

  return (
    <div className="animate-fade-in space-y-6 max-w-3xl">
      <h2 className="text-2xl font-bold neon-text">🎯 关键词监控</h2>

      {/* Input area */}
      <div className="glass-card p-5 space-y-4">
        <div>
          <label
            className="text-sm font-medium mb-2 block"
            style={{ color: "var(--text-secondary)" }}
          >
            监控关键词
          </label>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="例如: GPT-5, Claude 4, AI Agent..."
            className="w-full bg-white/5 border rounded-xl px-4 py-3 text-sm outline-none transition-all
              focus:border-cyan-400/50 focus:bg-white/10"
            style={{
              borderColor: "var(--border-color)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        {/* Quick categories */}
        <div>
          <label
            className="text-xs mb-2 block"
            style={{ color: "var(--text-secondary)" }}
          >
            分类（可选）
          </label>
          <div className="flex flex-wrap gap-2">
            {quickCategories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-3 py-1 rounded-full text-xs transition-all ${
                  category === c
                    ? "bg-cyan-500/20 text-cyan-400 border border-cyan-400/30"
                    : "bg-white/5 border border-white/10 hover:border-cyan-400/20"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleAdd}
          disabled={loading || !input.trim()}
          className="w-full py-2.5 rounded-xl font-medium transition-all
            bg-gradient-to-r from-cyan-500/20 to-purple-500/20
            hover:from-cyan-500/30 hover:to-purple-500/30
            border border-cyan-400/20 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "添加中…" : "+ 添加关键词"}
        </button>
      </div>

      {/* Keyword list */}
      <div className="glass-card p-5">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <span>📋</span> 监控列表 ({keywords.length})
        </h3>
        {keywords.length === 0 ? (
          <p
            className="text-center py-8"
            style={{ color: "var(--text-secondary)" }}
          >
            还没有关键词，添加一个开始监控吧
          </p>
        ) : (
          <div className="space-y-2">
            {keywords.map((kw) => (
              <div
                key={kw.id}
                className={`flex items-center gap-3 p-3 rounded-xl transition-all ${
                  kw.enabled ? "bg-white/5" : "opacity-50"
                }`}
              >
                <button
                  onClick={() => handleToggle(kw.id, !!kw.enabled)}
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                    kw.enabled
                      ? "border-cyan-400 bg-cyan-400/20"
                      : "border-gray-600"
                  }`}
                >
                  {kw.enabled && (
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{kw.keyword}</p>
                  {kw.category && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400">
                      {kw.category}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(kw.id)}
                  className="text-red-400 hover:text-red-300 text-sm px-2 py-1 rounded-lg hover:bg-red-500/10 transition-colors"
                >
                  删除
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
