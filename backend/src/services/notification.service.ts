import type { Response } from "express";
import type { Discovery } from "../types/index.js";

export class NotificationService {
  private static instance: NotificationService;
  private clients: Set<Response> = new Set();

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  addClient(res: Response): void {
    this.clients.add(res);
    console.log(`[SSE] Client connected. Total: ${this.clients.size}`);
  }

  removeClient(res: Response): void {
    this.clients.delete(res);
    console.log(`[SSE] Client disconnected. Total: ${this.clients.size}`);
  }

  broadcast(type: string, data: unknown): void {
    const message = `data: ${JSON.stringify({ type, data, timestamp: new Date().toISOString() })}\n\n`;
    this.clients.forEach((client) => {
      client.write(message);
    });
  }

  notifyDiscovery(discovery: Discovery & { keyword?: string }): void {
    this.broadcast("discovery", discovery);
  }

  notifyLog(message: string, level: "info" | "warn" | "error" = "info"): void {
    this.broadcast("log", { message, level });
  }

  notifyStatus(status: string): void {
    this.broadcast("status", { status });
  }
}
