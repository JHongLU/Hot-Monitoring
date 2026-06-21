import { useState, useEffect } from "react";
import { Icon } from "@iconify/react";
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
    <div className="space-y-6 max-w-lg">
      <h2
        className="text-sm font-semibold uppercase tracking-wider"
        style={{ color: "var(--text-secondary)" }}
      >
        设置
      </h2>

      <div className="glass p-5 space-y-5">
        <div>
          <label
            className="text-xs font-medium mb-1.5 block"
            style={{ color: "var(--text-secondary)" }}
          >
            爬取间隔（分钟）
          </label>
          <input
            type="number"
            min="1"
            max="120"
            value={settings.crawl_interval || "60"}
            onChange={(e) =>
              setSettings({ ...settings, crawl_interval: e.target.value })
            }
            className="w-full bg-transparent border rounded-md px-3 py-2 text-sm font-mono outline-none"
            style={{
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div>
          <label
            className="text-xs font-medium mb-1.5 block"
            style={{ color: "var(--text-secondary)" }}
          >
            AI 模型
          </label>
          <select
            value={settings.ai_model || "deepseek/deepseek-v4-flash"}
            onChange={(e) =>
              setSettings({ ...settings, ai_model: e.target.value })
            }
            className="w-full bg-transparent border rounded-md px-3 py-2 text-sm font-mono outline-none"
            style={{
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
            }}
          >
            <option value="deepseek/deepseek-v4-flash">
              DeepSeek V4 Flash
            </option>
            <option value="deepseek/deepseek-chat-v3-0324:free">
              DeepSeek V3 (Free)
            </option>
            <option value="openai/gpt-4o">GPT-4o</option>
            <option value="anthropic/claude-3.5-sonnet">
              Claude 3.5 Sonnet
            </option>
          </select>
        </div>

        <button
          onClick={handleSave}
          className="w-full py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
          style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}
        >
          <Icon
            icon={saved ? "lucide:check" : "lucide:save"}
            className="w-4 h-4"
          />
          {saved ? "Saved" : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
