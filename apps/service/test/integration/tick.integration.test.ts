import { describe, it, expect, vi } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { openDatabase } from "../../src/db/connection.js";
import { ProfilesRepo } from "../../src/db/repositories/profiles.js";
import { SeenListingsRepo } from "../../src/db/repositories/seenListings.js";
import { NotificationsRepo } from "../../src/db/repositories/notifications.js";
import { SessionRepo } from "../../src/db/repositories/session.js";
import { AppLogRepo } from "../../src/db/repositories/appLog.js";
import { EventBus } from "../../src/eventBus/eventBus.js";
import { SessionService } from "../../src/session/sessionService.js";
import { ManualBrowserSolver } from "../../src/session/manualBrowserSolver.js";
import { runTick } from "../../src/scheduler/runTick.js";
import { searchOnce } from "../../src/fetcher/fetch.js";

const REAL = readFileSync(join(__dirname, "../fixtures/is24-page1.json"), "utf8");

function fakeIs24(behavior: { status: number; body?: string }[]) {
  let i = 0;
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    const s = createServer((_req, res) => {
      const b = behavior[i] ?? behavior[behavior.length - 1]!; i++;
      res.statusCode = b.status;
      res.setHeader("Content-Type", "application/json");
      res.end(b.body ?? REAL);
    });
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as AddressInfo).port;
      resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => s.close(() => r())) });
    });
  });
}

function fakeDiscord() {
  const calls: any[] = [];
  return new Promise<{ url: string; close: () => Promise<void>; calls: any[] }>((resolve) => {
    const s = createServer((req, res) => {
      let raw = ""; req.on("data", (c) => raw += c); req.on("end", () => { calls.push(JSON.parse(raw)); res.statusCode = 204; res.end(); });
    });
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as AddressInfo).port;
      resolve({ url: `http://127.0.0.1:${port}/webhook`, close: () => new Promise((r) => s.close(() => r())), calls });
    });
  });
}

// Test fetcher built on top of the existing undici-based searchOnce. Production uses
// the Playwright-based fetcher (which we cannot exercise in unit tests because it
// would require a real Chromium); the runTick orchestration is the same.
function makeFetcherForTest(baseUrl: string) {
  const cookies = [{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }];
  return (filters: any, opts: any) => searchOnce(filters, opts, { cookies, userAgent: "TestUA", baseUrlOverride: baseUrl });
}

describe("runTick (integration)", () => {
  it("first tick: every listing is NEW, gets posted to Discord, all rows persisted", async () => {
    const is24 = await fakeIs24([{ status: 200 }]);
    const discord = await fakeDiscord();
    try {
      const db = openDatabase(":memory:");
      const profiles = new ProfilesRepo(db);
      const seen = new SeenListingsRepo(db);
      const notifs = new NotificationsRepo(db);
      const session = new SessionRepo(db);
      const log = new AppLogRepo(db);
      const bus = new EventBus();
      const sessionSvc = new SessionService(session, new ManualBrowserSolver());

      session.applyCookies([{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }], "UA");

      const profile = profiles.create({
        name: "Test",
        filters: { geocodes: ["1276003001"], price: { max: 499 }, pricetype: "rentpermonth" },
        intervalMinutes: 60,
        webhookUrl: discord.url,
      });

      const result = await runTick({
        profile, profiles, seen, notifs, log, bus, sessionSvc,
        fetchOnce: makeFetcherForTest(is24.url),
        rateLimiter: { take: vi.fn().mockResolvedValue(undefined) } as any,
      });

      expect(result.counts.new).toBe(20);
      expect(result.counts.updated).toBe(0);
      expect(discord.calls.length).toBe(20);
      expect(seen.findExposeIds(profile.id).length).toBe(20);
      const refreshed = profiles.findById(profile.id)!;
      expect(refreshed.lastRunStatus).toBe("ok");
    } finally { await is24.close(); await discord.close(); }
  });

  it("session expired tick: marks profile + emits event, no Discord calls", async () => {
    const is24 = await fakeIs24([{ status: 401, body: "<html><title>Ich bin kein Roboter</title></html>" }]);
    const discord = await fakeDiscord();
    try {
      const db = openDatabase(":memory:");
      const profiles = new ProfilesRepo(db);
      const seen = new SeenListingsRepo(db);
      const notifs = new NotificationsRepo(db);
      const session = new SessionRepo(db);
      const log = new AppLogRepo(db);
      const bus = new EventBus();
      const sessionSvc = new SessionService(session, new ManualBrowserSolver());
      session.applyCookies([{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }], "UA");
      const profile = profiles.create({
        name: "Test",
        filters: { geocodes: ["1276003001"], price: { max: 499 }, pricetype: "rentpermonth" },
        intervalMinutes: 60,
        webhookUrl: discord.url,
      });

      const events: any[] = []; bus.subscribe((e) => events.push(e));
      const result = await runTick({
        profile, profiles, seen, notifs, log, bus, sessionSvc,
        fetchOnce: makeFetcherForTest(is24.url),
        rateLimiter: { take: vi.fn().mockResolvedValue(undefined) } as any,
      });

      expect(result.counts.new).toBe(0);
      expect(profiles.findById(profile.id)!.lastRunStatus).toBe("session_expired");
      expect(session.read().status).toBe("expired");
      expect(events.some((e) => e.type === "session.expired")).toBe(true);
      expect(discord.calls.length).toBe(0);
    } finally { await is24.close(); await discord.close(); }
  });
});
