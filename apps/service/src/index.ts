import { createServer } from "node:http";
import { join } from "node:path";
import { loadConfig } from "./config.js";
import { createApiContext } from "./api/server.js";
import { attachWebSocket } from "./api/ws.js";
import { Scheduler } from "./scheduler/scheduler.js";
import { runTick } from "./scheduler/runTick.js";
import { TokenBucket } from "./notifier/rateLimiter.js";
import { createLogger } from "./logger.js";
import { configureBrowser, searchOncePlaywright, openBrowserForReauth, closeBrowser } from "./fetcher/playwrightFetch.js";

async function main() {
  const config = loadConfig();
  const dbPath = join(config.dataDir, "watcher.sqlite");
  const profileDir = join(config.dataDir, "chrome-profile");

  configureBrowser({ profileDir, headless: false });

  const { app, ctx } = createApiContext({ dbPath });
  const log = createLogger(config.logLevel, ctx.appLogRepo);

  // The persistent Chromium profile manages cookies; flip session to "ok" so
  // tick attempts can run. The fetcher itself surfaces SESSION_EXPIRED if WAF
  // throws 401 / serves a captcha page.
  if (ctx.sessionRepo.read().status !== "ok") {
    ctx.sessionRepo.applyCookies([], "playwright-managed");
  }

  ctx.openBrowserForReauth = async () => {
    await openBrowserForReauth();
    ctx.sessionRepo.applyCookies([], "playwright-managed");
  };

  ctx.previewFetch = (filters, sort) => searchOncePlaywright(filters, { sort: sort ?? 2, pageNumber: 1, pageSize: 20 });

  const rate = new TokenBucket({ capacity: 5, refillMs: 5000 });
  const scheduler = new Scheduler(
    (profile) => runTick({
      profile,
      profiles: ctx.profilesRepo,
      seen: ctx.seenRepo,
      notifs: ctx.notifsRepo,
      log: ctx.appLogRepo,
      bus: ctx.bus,
      sessionSvc: ctx.sessionSvc,
      rateLimiter: rate,
      fetchOnce: (filters, opts) => searchOncePlaywright(filters, opts),
    }),
    { jitterPct: 10, minIntervalMinutes: 5 }
  );

  ctx.runNow = (profile) => scheduler.runNow(profile);

  for (const p of ctx.profilesRepo.list()) {
    if (p.enabled) {
      try { scheduler.start(p); log.info({ profileId: p.id }, "profile started"); }
      catch (err) { log.warn({ err }, `profile ${p.id} not started`); }
    }
  }

  const http = createServer(app);
  attachWebSocket(http, ctx);
  http.listen(config.port, "127.0.0.1", () => log.info(`listening on http://127.0.0.1:${config.port}`));

  const shutdown = async () => {
    log.info("shutting down");
    scheduler.stopAll();
    await closeBrowser().catch(() => {});
    http.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => { console.error(err); process.exit(1); });
