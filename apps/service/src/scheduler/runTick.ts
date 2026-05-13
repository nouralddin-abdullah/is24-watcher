import type { ProfilesRepo } from "../db/repositories/profiles.js";
import type { SeenListingsRepo } from "../db/repositories/seenListings.js";
import type { NotificationsRepo } from "../db/repositories/notifications.js";
import type { AppLogRepo } from "../db/repositories/appLog.js";
import type { EventBus } from "../eventBus/eventBus.js";
import type { SessionService } from "../session/sessionService.js";
import type { Profile, ProfileFilters } from "@is24/shared-types";
import type { TokenBucket } from "../notifier/rateLimiter.js";
import type { ParsedSearchResponse } from "../fetcher/parse.js";
import type { SearchUrlOpts } from "../filters/serialize.js";
import { computeDiff } from "../diff/diff.js";
import { sendListingToDiscord } from "../notifier/discord.js";
import { IS24Error } from "../fetcher/errors.js";

const SAFETY_PAGE_CAP = 5;

export type FetchOnce = (filters: ProfileFilters, opts: SearchUrlOpts) => Promise<ParsedSearchResponse>;

export interface RunTickDeps {
  profile: Profile;
  profiles: ProfilesRepo;
  seen: SeenListingsRepo;
  notifs: NotificationsRepo;
  log: AppLogRepo;
  bus: EventBus;
  sessionSvc: SessionService;
  rateLimiter: TokenBucket;
  fetchOnce: FetchOnce;
}

export interface TickResult {
  counts: { new: number; updated: number; unchanged: number };
}

export async function runTick(deps: RunTickDeps): Promise<TickResult> {
  const { profile, profiles, seen, notifs, log, bus, sessionSvc, rateLimiter, fetchOnce } = deps;
  const at = new Date().toISOString();
  bus.emit({ type: "tick.started", profileId: profile.id, at });

  try {
    await sessionSvc.getValidSession();
  } catch {
    sessionSvc.expire();
    bus.emit({ type: "session.expired", at: new Date().toISOString() });
    profiles.markRun(profile.id, "session_expired", "no valid session");
    log.write("warn", `profile ${profile.id} skipped: no session`);
    return { counts: { new: 0, updated: 0, unchanged: 0 } };
  }

  const allFresh: { listing: any; modificationDate: string | null; price: number }[] = [];

  try {
    // Dedupe by expose ID across pages — IS24 can return overlapping pages when listings shift.
    const seenIdsThisTick = new Set<string>();
    for (let page = 1; page <= SAFETY_PAGE_CAP; page++) {
      const out = await fetchOnce(profile.filters, { sort: profile.sort, pageNumber: page, pageSize: 20 });
      let newOnPage = 0;
      for (const l of out.listings) {
        if (seenIdsThisTick.has(l.id)) continue;
        seenIdsThisTick.add(l.id);
        allFresh.push({ listing: l, modificationDate: l.modificationDate ?? null, price: l.price });
        newOnPage++;
      }
      if (!out.paging.nextHref || newOnPage === 0) break;
    }
  } catch (err) {
    if (err instanceof IS24Error && err.kind === "SESSION_EXPIRED") {
      sessionSvc.expire();
      bus.emit({ type: "session.expired", at: new Date().toISOString() });
      profiles.markRun(profile.id, "session_expired", err.message);
      log.write("warn", `profile ${profile.id} session expired`, { kind: err.kind });
      return { counts: { new: 0, updated: 0, unchanged: 0 } };
    }
    if (err instanceof IS24Error && err.kind === "RATE_LIMITED") {
      profiles.markRun(profile.id, "rate_limited", err.message);
      log.write("warn", `profile ${profile.id} rate limited`);
      return { counts: { new: 0, updated: 0, unchanged: 0 } };
    }
    profiles.markRun(profile.id, "error", (err as Error).message);
    log.write("error", `profile ${profile.id} tick failed`, { error: (err as Error).message });
    return { counts: { new: 0, updated: 0, unchanged: 0 } };
  }

  const seenMap = new Map<string, { lastPrice: number | null; lastModification: string | null }>();
  for (const id of seen.findExposeIds(profile.id)) {
    const row = seen.find(profile.id, id)!;
    seenMap.set(id, { lastPrice: row.lastPrice, lastModification: row.lastModification });
  }

  const events = computeDiff(allFresh.map((x) => x.listing), seenMap);

  let counts = { new: 0, updated: 0, unchanged: 0 };
  for (const ev of events) {
    seen.upsert(profile.id, ev.listing, { modificationDate: ev.listing.modificationDate, price: ev.listing.price });
    if (ev.kind === "new") counts.new++;
    if (ev.kind === "updated") counts.updated++;
    if (ev.kind === "unchanged") counts.unchanged++;
    const shouldNotify = ev.kind === "new" || (ev.kind === "updated" && profile.notifyUpdates);
    if (shouldNotify) {
      await rateLimiter.take();
      try {
        const r = await sendListingToDiscord(profile.webhookUrl, ev.kind, ev.listing, profile.name);
        notifs.insert({ profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind as "new" | "updated", webhookStatus: r.status, errorMessage: null });
        bus.emit({ type: "notification.sent", profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind, at: new Date().toISOString() });
      } catch (err) {
        notifs.insert({ profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind as "new" | "updated", webhookStatus: null, errorMessage: (err as Error).message });
        bus.emit({ type: "notification.failed", profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind, reason: (err as Error).message, at: new Date().toISOString() });
      }
    }
  }

  profiles.markRun(profile.id, "ok", `new=${counts.new} updated=${counts.updated}`);
  bus.emit({ type: "tick.finished", profileId: profile.id, at: new Date().toISOString(), counts });
  return { counts };
}
