import { describe, it, expect } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { request } from "undici";
import { createApiContext, buildApp } from "../../src/api/server.js";
import type { ParsedSearchResponse } from "../../src/fetcher/parse.js";
import type { ProfileFilters } from "@is24/shared-types";

async function bootApp(opts?: {
  previewFetch?: (filters: ProfileFilters, sort: number) => Promise<ParsedSearchResponse>;
  webhookUrlValidator?: (url: string) => boolean;
}) {
  const { app, ctx } = createApiContext({ dbPath: ":memory:" });
  if (opts?.previewFetch) ctx.previewFetch = opts.previewFetch;
  if (opts?.webhookUrlValidator) ctx.webhookUrlValidator = opts.webhookUrlValidator;
  const server = app.listen(0);
  await new Promise<void>((r) => server.on("listening", () => r()));
  const port = (server.address() as any).port;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())), ctx };
}

function makeFakeDiscordServer() {
  const calls: any[] = [];
  return new Promise<{ url: string; close: () => Promise<void>; calls: any[] }>((resolve) => {
    const s = createServer((req, res) => {
      let raw = ""; req.on("data", (c) => raw += c); req.on("end", () => {
        calls.push(JSON.parse(raw)); res.statusCode = 204; res.end();
      });
    });
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as AddressInfo).port;
      resolve({ url: `http://127.0.0.1:${port}/api/webhooks/123/abc`, close: () => new Promise((r) => s.close(() => r())), calls });
    });
  });
}

function makeFakePreviewFetch(totalHits: number, listingCount: number) {
  const listings = Array.from({ length: listingCount }, (_, i) => ({
    id: String(i + 1),
    title: `Listing ${i + 1}`,
    type: "search:ApartmentRent",
    price: 500 + i * 10,
    currency: "EUR",
    livingSpace: 50,
    rooms: 2,
    address: { city: "Berlin" },
    url: `https://www.immobilienscout24.de/expose/${i + 1}`,
  }));
  const response: ParsedSearchResponse = {
    listings: listings as any,
    paging: {
      pageNumber: 1,
      pageSize: 20,
      numberOfPages: Math.ceil(totalHits / 20),
      numberOfHits: totalHits,
      numberOfListings: listingCount,
      nextHref: null,
    },
  };
  return (_filters: ProfileFilters, _sort: number) => Promise.resolve(response);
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

  it("POST /profiles/preview returns totalHits and sample (max 5)", async () => {
    const previewFetch = makeFakePreviewFetch(42, 20);
    const a = await bootApp({ previewFetch });
    try {
      const r = await request(`${a.url}/profiles/preview`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ filters: { geocodes: ["1276003001"], price: { max: 1200 }, pricetype: "rentpermonth" } }),
      });
      expect(r.statusCode).toBe(200);
      const body = await r.body.json() as any;
      expect(body.totalHits).toBe(42);
      expect(Array.isArray(body.sample)).toBe(true);
      expect(body.sample.length).toBe(5);
    } finally { await a.close(); }
  });

  it("POST /profiles/preview with invalid filters returns 400", async () => {
    const previewFetch = makeFakePreviewFetch(0, 0);
    const a = await bootApp({ previewFetch });
    try {
      const r = await request(`${a.url}/profiles/preview`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ filters: { geocodes: [], price: { max: 1200 }, pricetype: "rentpermonth" } }),
      });
      expect(r.statusCode).toBe(400);
    } finally { await a.close(); }
  });

  it("POST /webhooks/test with valid URL pointing at a fake Discord server returns 200 with ok:true", async () => {
    const fakeDiscord = await makeFakeDiscordServer();
    // Use an injected validator that accepts the fake server's URL to bypass Discord-prefix requirement.
    const a = await bootApp({ webhookUrlValidator: () => true });
    try {
      const r = await request(`${a.url}/webhooks/test`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: fakeDiscord.url }),
      });
      expect(r.statusCode).toBe(200);
      const body = await r.body.json() as any;
      expect(body.ok).toBe(true);
      expect(body.status).toBe(204);
    } finally { await a.close(); await fakeDiscord.close(); }
  });

  it("POST /webhooks/test with non-Discord URL returns 400", async () => {
    const a = await bootApp();
    try {
      const r = await request(`${a.url}/webhooks/test`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "https://example.com/webhook" }),
      });
      expect(r.statusCode).toBe(400);
      const body = await r.body.json() as any;
      expect(body.error).toBe("invalid_webhook_url");
    } finally { await a.close(); }
  });
});
