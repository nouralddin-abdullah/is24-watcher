import { Router } from "express";
import type { ApiContext } from "../server.js";
export function historyRouter(ctx: ApiContext): Router {
  const r = Router();
  r.get("/", (req, res) => {
    const profileId = req.query.profileId ? Number(req.query.profileId) : undefined;
    const limit = Math.min(Number(req.query.limit ?? 200), 1000);
    if (profileId) {
      res.json(ctx.notifsRepo.listSince(profileId, "1970-01-01T00:00:00Z"));
    } else {
      res.json(ctx.notifsRepo.listRecent(limit));
    }
  });
  return r;
}
