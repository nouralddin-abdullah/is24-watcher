import { Router } from "express";
import { z } from "zod";
import type { ApiContext } from "../server.js";
import { IS24Error } from "../../fetcher/errors.js";

const Range = z.object({ min: z.number().optional(), max: z.number().optional() }).optional();
const FiltersSchema = z.object({
  geocodes: z.array(z.string()).min(1),
  price: z.object({ min: z.number().optional(), max: z.number().optional() }),
  pricetype: z.enum(["rentpermonth", "calculatedtotalrent"]),
  rooms: Range,
  livingspace: Range,
  constructionyear: Range,
  floor: Range,
  equipment: z.array(z.string()).optional(),
  apartmenttype: z.array(z.string()).optional(),
  heatingtype: z.array(z.string()).optional(),
  petsallowed: z.array(z.string()).optional(),
  energyefficiencyclass: z.array(z.string()).optional(),
  exclusioncriteria: z.array(z.string()).optional(),
  haspromotion: z.boolean().optional(),
  newbuilding: z.boolean().optional(),
  firstactivation: z.union([z.literal(1), z.literal(3), z.literal(7), z.literal(14), z.literal(30)]).optional(),
  noprovision: z.boolean().optional(),
  wbs: z.boolean().optional(),
  hideWbs: z.boolean().optional(),
  minimuminternetspeed: z.union([z.literal(100000), z.literal(250000), z.literal(1000000)]).optional(),
}).passthrough();

const CreateSchema = z.object({
  name: z.string().min(1),
  enabled: z.boolean().optional(),
  filters: FiltersSchema,
  sort: z.number().optional(),
  intervalMinutes: z.number().int().min(5).max(1440),
  webhookUrl: z.string().url(),
  notifyUpdates: z.boolean().optional(),
  maxPagesPerTick: z.number().int().min(1).max(100).optional(),
  // Discord role ids are numeric strings (snowflakes). Allow empty string ↔ no mention.
  mentionRoleId: z.string().regex(/^\d{6,32}$/).optional().or(z.literal("")),
});

const UpdateSchema = CreateSchema.partial();

const PreviewSchema = z.object({
  filters: FiltersSchema,
  sort: z.number().optional(),
});

export function profilesRouter(ctx: ApiContext): Router {
  const r = Router();
  r.get("/", (_req, res) => res.json(ctx.profilesRepo.list()));
  r.post("/", (req, res) => {
    const parsed = CreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_body", details: parsed.error.format() });
    const created = ctx.profilesRepo.create(parsed.data as any);
    // Auto-start polling for the new profile so the user doesn't need to restart the service.
    if (created.enabled && ctx.schedulerStart) {
      try { ctx.schedulerStart(created); } catch { /* surfaced via lastRunStatus on first tick */ }
    }
    res.status(201).json(created);
  });
  r.post("/preview", async (req, res) => {
    const parsed = PreviewSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_body", details: parsed.error.format() });
    if (!ctx.previewFetch) return res.status(503).json({ error: "preview_not_wired" });
    const { filters, sort } = parsed.data;
    try {
      const result = await ctx.previewFetch(filters as any, sort ?? 2);
      return res.json({
        totalHits: result.paging.numberOfHits,
        sample: result.listings.slice(0, 5),
      });
    } catch (err) {
      if (err instanceof IS24Error) {
        if (err.kind === "SESSION_EXPIRED") return res.status(503).json({ error: "session_expired" });
        if (err.kind === "RATE_LIMITED") return res.status(503).json({ error: "rate_limited" });
      }
      return res.status(502).json({ error: (err as Error).message });
    }
  });
  r.get("/:id", (req, res) => {
    const found = ctx.profilesRepo.findById(Number(req.params.id));
    if (!found) return res.status(404).json({ error: "not_found" });
    res.json(found);
  });
  r.put("/:id", (req, res) => {
    const id = Number(req.params.id);
    const parsed = UpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_body", details: parsed.error.format() });
    ctx.profilesRepo.update(id, parsed.data as any);
    const updated = ctx.profilesRepo.findById(id);
    // Restart the scheduler timer so interval/enabled changes take effect.
    if (ctx.schedulerStop) ctx.schedulerStop(id);
    if (updated?.enabled && ctx.schedulerStart) {
      try { ctx.schedulerStart(updated); } catch { /* recorded on first tick */ }
    }
    res.json(updated);
  });
  r.delete("/:id", (req, res) => {
    const id = Number(req.params.id);
    if (ctx.schedulerStop) ctx.schedulerStop(id);
    ctx.profilesRepo.delete(id);
    res.status(204).end();
  });
  r.post("/:id/run-now", async (req, res) => {
    const profile = ctx.profilesRepo.findById(Number(req.params.id));
    if (!profile) return res.status(404).json({ error: "not_found" });
    if (!ctx.runNow) return res.status(503).json({ error: "scheduler_not_wired" });
    try {
      const result = await ctx.runNow(profile);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });
  return r;
}
