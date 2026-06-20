import { useEffect, useRef } from "react";
import { useAppStore } from "../store";

export function NotificationCenter() {
  const { logs, addLog, addDiscovery, setStatus } = useAppStore();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // Connect to SSE
    const es = new EventSource("/api/events");
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const { type, data, timestamp } = JSON.parse(event.data);

        switch (type) {
          case "connected":
            addLog({
              id: 0,
              message: "🔗 SSE 已连接到服务器",
              level: "info",
              timestamp: timestamp || new Date().toISOString(),
            });
            break;

          case "discovery":
            addDiscovery(data);
            addLog({
              id: 0,
              message: `🔥 新热点: ${data.title?.slice(0, 60)}… [${data.source}]`,
              level: "warn",
              timestamp: timestamp || new Date().toISOString(),
            });
            // Browser notification
            if (Notification.permission === "granted") {
              new Notification("🔥 新热点发现", {
                body: data.title?.slice(0, 100),
                icon: "🔭",
              });
            }
            break;

          case "log":
            addLog({
              id: 0,
              message: data.message,
              level: data.level || "info",
              timestamp: timestamp || new Date().toISOString(),
            });
            break;

          case "status":
            setStatus(data.status);
            break;
        }
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      addLog({
        id: 0,
        message: "⚠️ SSE 连接中断，正在重连…",
        level: "error",
        timestamp: new Date().toISOString(),
      });
    };

    // Request notification permission
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }

    return () => {
      es.close();
    };
  }, [addLog, addDiscovery, setStatus]);

  return (
    <div className="fixed bottom-0 left-0 lg:left-64 right-0 z-30 p-4 pointer-events-none">
      {/* Latest log toast */}
      {logs.slice(0, 1).map((log) => (
        <div
          key={log.id}
          className="toast-enter pointer-events-auto glass-card p-3 max-w-lg mx-auto flex items-center gap-3"
        >
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              log.level === "error"
                ? "bg-red-400"
                : log.level === "warn"
                  ? "bg-yellow-400"
                  : "bg-cyan-400"
            }`}
          />
          <span className="text-sm truncate">{log.message}</span>
          <span
            className="text-[10px] flex-shrink-0 font-mono"
            style={{ color: "var(--text-secondary)" }}
          >
            {new Date(log.timestamp).toLocaleTimeString("zh-CN")}
          </span>
        </div>
      ))}
    </div>
  );
}
