/**
 * apps/service/src/start.ts
 *
 * Importable entrypoint for the watcher service. Both the dev CLI
 * (`apps/service/src/index.ts`) and the packaged Electron app
 * (`apps/ui/electron/main.ts`) call `startService()` to boot the API +
 * scheduler + Playwright fetcher in the current process.
 */
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import type { ServiceConfig } from "./config.js";
import { loadConfig } from "./config.js";
import { createApiContext, type ApiContext } from "./api/server.js";
import { attachWebSocket } from "./api/ws.js";
import { Scheduler } from "./scheduler/scheduler.js";
import { runTick } from "./scheduler/runTick.js";
import { TokenBucket } from "./notifier/rateLimiter.js";
import { createLogger } from "./logger.js";
import {
  configureBrowser,
  searchOncePlaywright,
  openBrowserForReauth,
  closeBrowser,
} from "./fetcher/playwrightFetch.js";

export interface StartServiceOptions {
  /** Override loadConfig() — useful for embedded mode (Electron main). */
  config?: Partial<ServiceConfig>;
  /** Force headless Chromium. Default: false so the user can solve captchas. */
  headless?: boolean;
  /** Optional callback fired once the HTTP server is listening. */
  onListening?: (port: number) => void;
}

export interface ServiceHandle {
  ctx: ApiContext;
  http: Server;
  stop: () => Promise<void>;
}

/**
 * Boot the watcher service. Returns a handle so the caller (e.g. Electron
 * main process) can stop it cleanly on app quit.
 */
export async function startService(opts: StartServiceOptions = {}): Promise<ServiceHandle> {
  const cfg = { ...loadConfig(), ...(opts.config ?? {}) };
  const dbPath = join(cfg.dataDir, "watcher.sqlite");
  const profileDir = join(cfg.dataDir, "chrome-profile");

  configureBrowser({ profileDir, headless: opts.headless ?? false });

  const { app, ctx } = createApiContext({ dbPath });
  const log = createLogger(cfg.logLevel, ctx.appLogRepo);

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

  ctx.previewFetch = (filters, sort) =>
    searchOncePlaywright(filters, { sort: sort ?? 2, pageNumber: 1, pageSize: 20 });

  const rate = new TokenBucket({ capacity: 5, refillMs: 5000 });
  const scheduler = new Scheduler(
    (profile) =>
      runTick({
        profile,
        profiles: ctx.profilesRepo,
        seen: ctx.seenRepo,
        notifs: ctx.notifsRepo,
        log: ctx.appLogRepo,
        bus: ctx.bus,
        sessionSvc: ctx.sessionSvc,
        rateLimiter: rate,
        fetchOnce: (filters, fetchOpts) => searchOncePlaywright(filters, fetchOpts),
      }),
    { jitterPct: 10, minIntervalMinutes: 5 }
  );

  ctx.runNow = (profile) => scheduler.runNow(profile);
  ctx.schedulerStart = (profile) => {
    try { scheduler.start(profile); log.info({ profileId: profile.id }, "profile scheduled"); }
    catch (err) { log.warn({ err }, `profile ${profile.id} not scheduled`); }
  };
  ctx.schedulerStop = (profileId) => {
    scheduler.stop(profileId);
    log.info({ profileId }, "profile unscheduled");
  };

  for (const p of ctx.profilesRepo.list()) {
    if (p.enabled) {
      try { scheduler.start(p); log.info({ profileId: p.id }, "profile started"); }
      catch (err) { log.warn({ err }, `profile ${p.id} not started`); }
    }
  }

  const http = createServer(app);
  attachWebSocket(http, ctx);

  await new Promise<void>((resolve) => {
    http.listen(cfg.port, "127.0.0.1", () => {
      log.info(`listening on http://127.0.0.1:${cfg.port}`);
      opts.onListening?.(cfg.port);
      resolve();
    });
  });

  async function stop(): Promise<void> {
    log.info("shutting down");
    scheduler.stopAll();
    await closeBrowser().catch(() => {});
    await new Promise<void>((resolve) => http.close(() => resolve()));
  }

  return { ctx, http, stop };
}
