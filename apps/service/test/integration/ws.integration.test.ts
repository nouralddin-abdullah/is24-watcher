import { describe, it, expect } from "vitest";
import { WebSocket } from "ws";
import { createServer } from "node:http";
import { createApiContext } from "../../src/api/server.js";
import { attachWebSocket } from "../../src/api/ws.js";

describe("ws", () => {
  it("delivers a bus event to a connected client", async () => {
    const { app, ctx } = createApiContext({ dbPath: ":memory:" });
    const http = createServer(app);
    attachWebSocket(http, ctx);
    await new Promise<void>((r) => http.listen(0, "127.0.0.1", () => r()));
    const port = (http.address() as any).port;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    await new Promise<void>((r) => ws.on("open", () => r()));
    const received: any[] = [];
    ws.on("message", (m) => received.push(JSON.parse(m.toString())));
    ctx.bus.emit({ type: "log", level: "info", message: "hello", at: new Date().toISOString() });
    await new Promise((r) => setTimeout(r, 100));
    expect(received[0].message).toBe("hello");
    ws.close();
    await new Promise<void>((r) => http.close(() => r()));
  });
});
