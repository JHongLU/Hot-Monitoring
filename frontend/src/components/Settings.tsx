import { useState, useEffect } from "react";
import { api } from "../services/api";

export function Settings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    await api.updateSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="animate-fade-in space-y-6 max-w-2xl">
      <h2 className="text-2xl font-bold neon-text">⚙️ 设置</h2>

      <div className="glass-card p-5 space-y-5">
        <div>
          <label
            className="text-sm font-medium mb-2 block"
            style={{ color: "var(--text-secondary)" }}
          >
            爬取间隔（分钟）
          </label>
          <input
            type="number"
            min="1"
            max="60"
            value={settings.crawl_interval || "10"}
            onChange={(e) =>
              setSettings({ ...settings, crawl_interval: e.target.value })
            }
            className="w-full bg-white/5 border rounded-xl px-4 py-2.5 text-sm outline-none
              focus:border-cyan-400/50"
            style={{
              borderColor: "var(--border-color)",
              color: "var(--text-primary)",
            }}
          />
          <p
            className="text-xs mt-1.5"
            style={{ color: "var(--text-secondary)" }}
          >
            每隔多少分钟自动执行一次全网爬取和分析
          </p>
        </div>

        <div>
          <label
            className="text-sm font-medium mb-2 block"
            style={{ color: "var(--text-secondary)" }}
          >
            AI 模型
          </label>
          <select
            value={settings.ai_model || "deepseek/deepseek-v4-flash"}
            onChange={(e) =>
              setSettings({ ...settings, ai_model: e.target.value })
            }
            className="w-full bg-white/5 border rounded-xl px-4 py-2.5 text-sm outline-none
              focus:border-cyan-400/50"
            style={{
              borderColor: "var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <option value="deepseek/deepseek-v4-flash">
              DeepSeek V4 Flash
            </option>
            <option value="deepseek/deepseek-v4-pro">
              DeepSeek V4 Pro
            </option>
            <option value="openai/gpt-4o">GPT-4o</option>
            <option value="openai/gpt-4o-mini">GPT-4o Mini</option>
            <option value="anthropic/claude-3.5-sonnet">
              Claude 3.5 Sonnet
            </option>
            <option value="google/gemini-2.0-flash-001">
              Gemini 2.0 Flash
            </option>
            <option value="deepseek/deepseek-chat">DeepSeek V3</option>
          </select>
        </div>

        <button
          onClick={handleSave}
          className="w-full py-2.5 rounded-xl font-medium transition-all
            bg-gradient-to-r from-cyan-500/20 to-green-500/20
            hover:from-cyan-500/30 hover:to-green-500/30
            border border-cyan-400/20"
        >
          {saved ? "✅ 已保存" : "💾 保存设置"}
        </button>
      </div>

      {/* Info */}
      <div className="glass-card p-5 space-y-3">
        <h3 className="font-semibold">📡 信息源状态</h3>
        {[
          "Google News",
          "Hacker News",
          "Reddit",
          "GitHub Trending",
          "ArXiv",
          "Dev.to",
        ].map((src) => (
          <div key={src} className="flex items-center justify-between text-sm">
            <span>{src}</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              <span style={{ color: "var(--text-secondary)" }}>就绪</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
