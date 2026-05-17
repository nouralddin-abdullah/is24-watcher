import express from "express";
import type { Express } from "express";
import type { Profile, ProfileFilters } from "@is24/shared-types";
import { openDatabase } from "../db/connection.js";
import { ProfilesRepo } from "../db/repositories/profiles.js";
import { SeenListingsRepo } from "../db/repositories/seenListings.js";
import { NotificationsRepo } from "../db/repositories/notifications.js";
import { SessionRepo } from "../db/repositories/session.js";
import { AppLogRepo } from "../db/repositories/appLog.js";
import { EventBus } from "../eventBus/eventBus.js";
import { ManualBrowserSolver } from "../session/manualBrowserSolver.js";
import { SessionService } from "../session/sessionService.js";
import type { TickResult } from "../scheduler/runTick.js";
import type { ParsedSearchResponse } from "../fetcher/parse.js";
import { healthRouter } from "./routes/health.js";
import { profilesRouter } from "./routes/profiles.js";
import { historyRouter } from "./routes/history.js";
import { statusRouter } from "./routes/status.js";
import { sessionRouter } from "./routes/session.js";
import { webhooksRouter } from "./routes/webhooks.js";

export interface ApiContext {
  profilesRepo: ProfilesRepo;
  seenRepo: SeenListingsRepo;
  notifsRepo: NotificationsRepo;
  sessionRepo: SessionRepo;
  appLogRepo: AppLogRepo;
  bus: EventBus;
  solver: ManualBrowserSolver;
  sessionSvc: SessionService;
  // Wired by the entrypoint after construction; absent in tests that don't need a scheduler.
  runNow?: (profile: Profile) => Promise<TickResult>;
  // Scheduler lifecycle hooks — wired by index.ts so the CRUD routes can start/stop polling.
  schedulerStart?: (profile: Profile) => void;
  schedulerStop?: (profileId: number) => void;
  // Wired by the entrypoint to open a visible Chromium tab for the user to solve the captcha.
  openBrowserForReauth?: () => Promise<void>;
  // Injectable fetcher for POST /profiles/preview — wired by index.ts, overridable in tests.
  previewFetch?: (filters: ProfileFilters, sort: number) => Promise<ParsedSearchResponse>;
  // Injectable URL validator for /webhooks/test — overridable in tests to skip Discord-prefix check.
  webhookUrlValidator?: (url: string) => boolean;
}

export function createApiContext(opts: { dbPath: string }): { app: Express; ctx: ApiContext } {
  const db = openDatabase(opts.dbPath);
  const profilesRepo = new ProfilesRepo(db);
  const seenRepo = new SeenListingsRepo(db);
  const notifsRepo = new NotificationsRepo(db);
  const sessionRepo = new SessionRepo(db);
  const appLogRepo = new AppLogRepo(db);
  const bus = new EventBus();
  const solver = new ManualBrowserSolver();
  const sessionSvc = new SessionService(sessionRepo, solver);
  const ctx: ApiContext = { profilesRepo, seenRepo, notifsRepo, sessionRepo, appLogRepo, bus, solver, sessionSvc };
  return { app: buildApp(ctx), ctx };
}

export function buildApp(ctx: ApiContext): Express {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  // Allow Electron renderer (file:// origin) and localhost dev origins to call the API directly.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type");
    if (req.method === "OPTIONS") { res.sendStatus(204); return; }
    next();
  });
  app.use("/healthz", healthRouter());
  app.use("/status", statusRouter(ctx));
  app.use("/profiles", profilesRouter(ctx));
  app.use("/history", historyRouter(ctx));
  app.use("/session", sessionRouter(ctx));
  app.use("/webhooks", webhooksRouter(ctx));
  app.use((err: any, _req: any, res: any, _next: any) => {
    res.status(err.statusCode ?? 500).json({ error: err.message ?? "internal_error" });
  });
  return app;
}
