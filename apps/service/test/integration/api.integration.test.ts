import { describe, it, expect } from "vitest";
import { request } from "undici";
import { createApiContext, buildApp } from "../../src/api/server.js";

async function bootApp() {
  const { app, ctx } = createApiContext({ dbPath: ":memory:" });
  const server = app.listen(0);
  await new Promise<void>((r) => server.on("listening", () => r()));
  const port = (server.address() as any).port;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())), ctx };
}

describe("api integration", () => {
  it("GET /healthz returns ok", async () => {
    const a = await bootApp();
    try {
      const r = await request(`${a.url}/healthz`);
      expect(r.statusCode).toBe(200);
      const body = await r.body.json() as any;
      expect(body.ok).toBe(true);
    } finally { await a.close(); }
  });

  it("POST /profiles creates a profile, GET /profiles lists it", async () => {
    const a = await bootApp();
    try {
      const r1 = await request(`${a.url}/profiles`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "X", filters: { geocodes: ["1276003001"], price: { max: 499 }, pricetype: "rentpermonth" }, intervalMinutes: 60, webhookUrl: "https://discord/x" }),
      });
      expect(r1.statusCode).toBe(201);
      const created = await r1.body.json() as any;
      expect(created.id).toBeGreaterThan(0);

      const r2 = await request(`${a.url}/profiles`);
      const list = await r2.body.json() as any[];
      expect(list.length).toBe(1);
    } finally { await a.close(); }
  });

  it("POST /profiles rejects interval < 5", async () => {
    const a = await bootApp();
    try {
      const r = await request(`${a.url}/profiles`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "X", filters: { geocodes: ["1276003001"], price: { max: 499 }, pricetype: "rentpermonth" }, intervalMinutes: 1, webhookUrl: "https://discord/x" }),
      });
      expect(r.statusCode).toBe(400);
    } finally { await a.close(); }
  });

  it("POST /session/reauth-complete writes cookies", async () => {
    const a = await bootApp();
    try {
      const r = await request(`${a.url}/session/reauth-complete`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ cookies: [{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }], userAgent: "UA" }),
      });
      expect(r.statusCode).toBe(200);
      const state = a.ctx.sessionRepo.read();
      expect(state.status).toBe("ok");
    } finally { await a.close(); }
  });
});
