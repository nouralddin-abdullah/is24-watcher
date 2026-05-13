import { createServer } from "node:http";
import { join } from "node:path";
import { loadConfig } from "./config.js";
import { createApiContext } from "./api/server.js";
import { attachWebSocket } from "./api/ws.js";
import { Scheduler } from "./scheduler/scheduler.js";
import { runTick } from "./scheduler/runTick.js";
import { TokenBucket } from "./notifier/rateLimiter.js";
import { createLogger } from "./logger.js";

async function main() {
  const config = loadConfig();
  const dbPath = join(config.dataDir, "watcher.sqlite");
  const { app, ctx } = createApiContext({ dbPath });
  const log = createLogger(config.logLevel, ctx.appLogRepo);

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

  const shutdown = () => {
    log.info("shutting down");
    scheduler.stopAll();
    http.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => { console.error(err); process.exit(1); });
