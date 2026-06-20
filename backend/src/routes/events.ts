import { Router } from "express";
import { NotificationService } from "../services/notification.service.js";

export const eventsRouter = Router();

// GET SSE stream
eventsRouter.get("/", (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  // Send initial connection event
  res.write(
    `data: ${JSON.stringify({ type: "connected", data: { message: "SSE connected" } })}\n\n`,
  );

  // Register client
  const notifier = NotificationService.getInstance();
  notifier.addClient(res);

  // Cleanup on disconnect
  req.on("close", () => {
    notifier.removeClient(res);
  });
});
