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

const HARD_PAGE_CAP = 100; // safety floor: never walk more than this many pages even if user config asks.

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

  // Belt-and-suspenders: if the user excluded swap-flats, also drop any listing
  // whose title starts with "Tauschwohnung" or "Wohnungstausch" — different
  // brokers use different prefixes for what IS24 classifies as swap_flat.
  const hideTauschwohnungen = (profile.filters.exclusioncriteria ?? []).includes("swap_flat");
  const isTauschwohnung = (title: string) => /^\s*(Tauschwohnung|Wohnungstausch)\b/i.test(title);
  // WBS title-detection backstop for when IS24's wbs=false URL filter leaks.
  // The API has no structured WBS field per listing — only the title text.
  // Strategy: skip any listing whose title both (a) lacks negation cues and
  // (b) has a positive WBS-required cue. False positives drop wanted listings,
  // so the regexes are deliberately conservative.
  const hideWbs = profile.filters.hideWbs === true;
  // Validated against real fixture titles:
  //   "kein WBS erforderlich"                                    → NEGATION (keep)
  //   "WBS-frei!"                                                → NEGATION (keep)
  //   "WBS 60+ zwingend erforderlich!"                           → POSITIVE (drop)
  //   "Schöne 3-Zimmerwohnung mit WBS"                           → POSITIVE (drop)
  //   "WBS 160-220 oder einkommensabhängige Vermietung"          → POSITIVE (drop)
  const WBS_NEGATION_RE = /(ohne|kein(?:e[mnr]?)?|nicht|no)\s+WBS|WBS\s*[-‐]?\s*frei|WBS\s*nicht/i;
  const WBS_POSITIVE_RES: RegExp[] = [
    /\bWBS[\s\S]{0,40}\b(erforderlich|nötig|notwendig|pflicht|benötigt|zwingend|gefordert|erf\.?)\b/i,
    /\bmit\s+WBS\b/i,
    /\bnur\s+(?:mit|für)\s+WBS\b/i,
    /\bfür\s+(?:\d+er[\s,\-]*(?:und|oder|bzw\.?)?\s*)*WBS/i,  // "für 160er WBS", "für 160er-, 180er- oder 220er WBS-Inhaber"
    /\bWBS-?pflichtig\b/i,
    /\bWBS-?Inhaber\b/i,  // "WBS-Inhaber" = WBS-holder, i.e. WBS required
    /\bWBS\s*\d/i,        // "WBS 160", "WBS 60+"
    /\bWBS-Schein\b/i,
  ];
  const looksWbs = (title: string) => {
    if (WBS_NEGATION_RE.test(title)) return false;
    return WBS_POSITIVE_RES.some((re) => re.test(title));
  };

  try {
    // Dedupe by expose ID across pages — IS24 can return overlapping pages when listings shift.
    const seenIdsThisTick = new Set<string>();
    const pageCap = Math.max(1, Math.min(HARD_PAGE_CAP, profile.maxPagesPerTick ?? 1));
    for (let page = 1; page <= pageCap; page++) {
      const out = await fetchOnce(profile.filters, { sort: profile.sort, pageNumber: page, pageSize: 20 });
      // freshFromApi counts pre-filter exposes IS24 returned that we hadn't
      // already seen this tick. The page-loop break must key off THIS, not
      // post-filter survivors — otherwise a page that's 100% swap_flats or
      // WBS listings short-circuits paging and we miss valid matches further
      // down. (Real case: restrictive filters where IS24 returns swap_flats
      // first because exclusioncriteria=swap_flat is silently ignored.)
      let freshFromApi = 0;
      for (const l of out.listings) {
        if (seenIdsThisTick.has(l.id)) continue;
        seenIdsThisTick.add(l.id);
        freshFromApi++;
        if (hideTauschwohnungen && isTauschwohnung(l.title)) continue;
        if (hideWbs && looksWbs(l.title)) continue;
        allFresh.push({ listing: l, modificationDate: l.modificationDate ?? null, price: l.price });
      }
      if (!out.paging.nextHref || freshFromApi === 0) break;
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
    if (ev.kind === "new") counts.new++;
    if (ev.kind === "updated") counts.updated++;
    if (ev.kind === "unchanged") counts.unchanged++;

    const shouldNotify = ev.kind === "new" || (ev.kind === "updated" && profile.notifyUpdates);

    // Don't mark as "seen" until AFTER a successful notification; otherwise a
    // failed Discord send silently swallows the apartment forever (next tick
    // would diff it as "unchanged" and never retry).
    if (!shouldNotify) {
      seen.upsert(profile.id, ev.listing, { modificationDate: ev.listing.modificationDate, price: ev.listing.price });
      continue;
    }

    await rateLimiter.take();
    let sentOk = false;
    try {
      const r = await sendListingToDiscord(profile.webhookUrl, ev.kind, ev.listing, profile.name, {
        mentionRoleId: profile.mentionRoleId,
      });
      sentOk = r.status >= 200 && r.status < 300;
      notifs.insert({ profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind as "new" | "updated", webhookStatus: r.status, errorMessage: sentOk ? null : `HTTP ${r.status}` });
      if (sentOk) {
        bus.emit({ type: "notification.sent", profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind, at: new Date().toISOString() });
      } else {
        bus.emit({ type: "notification.failed", profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind, reason: `HTTP ${r.status}`, at: new Date().toISOString() });
      }
    } catch (err) {
      notifs.insert({ profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind as "new" | "updated", webhookStatus: null, errorMessage: (err as Error).message });
      bus.emit({ type: "notification.failed", profileId: profile.id, exposeId: ev.listing.id, kind: ev.kind, reason: (err as Error).message, at: new Date().toISOString() });
    }

    if (sentOk) {
      seen.upsert(profile.id, ev.listing, { modificationDate: ev.listing.modificationDate, price: ev.listing.price });
    }
    // If sentOk is false, listing stays unseen → next tick will retry it.
  }

  profiles.markRun(profile.id, "ok", `new=${counts.new} updated=${counts.updated}`);
  bus.emit({ type: "tick.finished", profileId: profile.id, at: new Date().toISOString(), counts });
  return { counts };
}
