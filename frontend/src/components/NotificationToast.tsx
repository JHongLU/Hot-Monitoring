import { useEffect, useRef } from "react";
import { Icon } from "@iconify/react";
import { useAppStore } from "../store";

export function NotificationToast() {
  const { logs, addLog, addDiscovery, setStatus } = useAppStore();
  const esRef = useRef<EventSource | null>(null);
  const latestLog = logs[0];

  useEffect(() => {
    const es = new EventSource("/api/events");
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const { type, data, timestamp } = JSON.parse(event.data);
        switch (type) {
          case "connected":
            addLog({
              id: 0,
              message: "已连接 SSE",
              level: "info",
              timestamp: timestamp || new Date().toISOString(),
            });
            break;
          case "discovery":
            addDiscovery(data);
            addLog({
              id: 0,
              message: `新发现: ${data.title?.slice(0, 60)}`,
              level: "warn",
              timestamp: timestamp || new Date().toISOString(),
            });
            if (Notification.permission === "granted") {
              new Notification("🔥 热点发现", {
                body: data.title?.slice(0, 100),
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
      } catch {}
    };

    if (Notification.permission === "default") Notification.requestPermission();

    return () => es.close();
  }, []);

  if (!latestLog) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm pointer-events-none">
      <div className="toast-enter pointer-events-auto glass px-4 py-3 flex items-start gap-3">
        <div
          className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
          style={{
            background:
              latestLog.level === "error"
                ? "var(--danger)"
                : latestLog.level === "warn"
                  ? "var(--warning)"
                  : "var(--accent)",
          }}
        />
        <div className="flex-1 min-w-0">
          <p
            className="text-xs leading-relaxed"
            style={{ color: "var(--text-primary)" }}
          >
            {latestLog.message}
          </p>
          <p
            className="text-[10px] mt-0.5 font-mono"
            style={{ color: "var(--text-tertiary)" }}
          >
            {new Date(latestLog.timestamp).toLocaleTimeString("zh-CN")}
          </p>
        </div>
      </div>
    </div>
  );
}
