import { Router } from "express";
import { z } from "zod";
import type { ApiContext } from "../server.js";

// Lenient on optional fields — different cookie exporters (Cookie-Editor, EditThisCookie,
// Playwright, raw DevTools) use different shapes (sameSite as "lax" vs "Lax" vs null,
// expires vs expirationDate, etc.). We only need name/value/domain/path for the cookie
// header; the rest is informational.
const Cookie = z.object({
  name: z.string(),
  value: z.string(),
  domain: z.string(),
  path: z.string(),
}).passthrough();

const CompleteSchema = z.object({
  cookies: z.array(Cookie).min(1),
  userAgent: z.string().min(1),
});

export function sessionRouter(ctx: ApiContext): Router {
  const r = Router();
  r.get("/", (_req, res) => res.json(ctx.sessionRepo.read()));
  r.post("/reauth-start", (_req, res) => {
    if (ctx.solver.isInProgress()) return res.status(409).json({ error: "reauth_in_progress" });
    void ctx.sessionSvc.beginReauth().promise.catch(() => { /* recorded in repo */ });
    res.status(202).json({ status: "started" });
  });
  r.post("/reauth-complete", (req, res) => {
    const parsed = CompleteSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_body" });
    if (!ctx.solver.isInProgress()) ctx.sessionRepo.applyCookies(parsed.data.cookies, parsed.data.userAgent);
    else ctx.solver.complete(parsed.data.cookies, parsed.data.userAgent);
    res.json(ctx.sessionRepo.read());
  });
  r.post("/expire", (_req, res) => { ctx.sessionRepo.expire(); res.json(ctx.sessionRepo.read()); });
  // Open the embedded Chromium so the user can solve the IS24 captcha. The persistent
  // profile retains cookies for subsequent fetches. Resolves when the apartment list
  // page is showing (or rejects on timeout).
  r.post("/open-browser", async (_req, res) => {
    if (!ctx.openBrowserForReauth) return res.status(503).json({ error: "browser_not_wired" });
    try {
      await ctx.openBrowserForReauth();
      res.json(ctx.sessionRepo.read());
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });
  return r;
}
