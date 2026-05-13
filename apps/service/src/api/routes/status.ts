import { Router } from "express";
import type { ApiContext } from "../server.js";
export function statusRouter(ctx: ApiContext): Router {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json({
      session: ctx.sessionRepo.read(),
      profiles: ctx.profilesRepo.list().map((p) => ({
        id: p.id, name: p.name, enabled: p.enabled,
        lastRunAt: p.lastRunAt, lastRunStatus: p.lastRunStatus, lastRunMessage: p.lastRunMessage,
        intervalMinutes: p.intervalMinutes,
      })),
    });
  });
  return r;
}
