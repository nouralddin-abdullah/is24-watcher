import type { Server } from "node:http";
import { WebSocketServer } from "ws";
import type { ApiContext } from "./server.js";

export function attachWebSocket(http: Server, ctx: ApiContext): WebSocketServer {
  const wss = new WebSocketServer({ server: http, path: "/ws" });
  wss.on("connection", (ws) => {
    const off = ctx.bus.subscribe((e) => {
      try { ws.send(JSON.stringify(e)); } catch { /* connection dying */ }
    });
    ws.on("close", () => off());
    ws.on("error", () => off());
  });
  return wss;
}
