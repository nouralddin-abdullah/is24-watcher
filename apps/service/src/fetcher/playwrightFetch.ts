import { chromium, type BrowserContext, type Page } from "playwright";
import type { ProfileFilters } from "@is24/shared-types";
import { serializeFilters, type SearchUrlOpts } from "../filters/serialize.js";
import { parseSearchResponse, type ParsedSearchResponse } from "./parse.js";
import { IS24Error } from "./errors.js";

const HOMEPAGE = "https://www.immobilienscout24.de/";
const SEARCH_BASE_PATH = "/Suche/de/berlin/berlin/wohnung-mieten";

let ctxPromise: Promise<BrowserContext> | null = null;
let warmPagePromise: Promise<Page> | null = null;
let initOpts: { profileDir: string; headless: boolean } | null = null;

export interface PlaywrightFetchOptions {
  profileDir: string;
  headless?: boolean;
}

export function configureBrowser(opts: PlaywrightFetchOptions): void {
  initOpts = { profileDir: opts.profileDir, headless: opts.headless ?? false };
}

function isContextClosedError(err: unknown): boolean {
  const msg = (err as Error)?.message ?? "";
  return /has been closed|Target page, context or browser has been closed|browser has disconnected|Browser closed/i.test(msg);
}

function resetBrowser(): void {
  ctxPromise = null;
  warmPagePromise = null;
}

async function getContext(): Promise<BrowserContext> {
  if (!initOpts) throw new Error("call configureBrowser() before fetching");
  if (!ctxPromise) {
    const opts = initOpts;
    ctxPromise = (async () => {
      const ctx = await chromium.launchPersistentContext(opts.profileDir, {
        headless: opts.headless,
        viewport: { width: 1280, height: 800 },
        // --start-minimized keeps the window out of the user's way during
        // routine fetches. openBrowserForReauth raises the window when the
        // user actually needs to solve a captcha.
        args: [
          "--disable-blink-features=AutomationControlled",
          "--start-minimized",
        ],
      });
      // If the user closes the window or Chromium crashes, drop the cached
      // singleton so the next call relaunches a fresh context instead of
      // throwing forever.
      ctx.on("close", () => { resetBrowser(); });
      return ctx;
    })();
  }
  return ctxPromise;
}

async function getWarmPage(): Promise<Page> {
  if (!warmPagePromise) {
    warmPagePromise = (async () => {
      const ctx = await getContext();
      const existing = ctx.pages().filter((p) => !p.isClosed());
      const page = existing.length > 0 ? existing[0]! : await ctx.newPage();
      // If the page closes mid-life, drop the warm reference so we make a new one next tick.
      page.on("close", () => { warmPagePromise = null; });
      if (!page.url().startsWith("https://www.immobilienscout24.de/")) {
        await page.goto(HOMEPAGE, { waitUntil: "domcontentloaded", timeout: 30000 });
      }
      return page;
    })();
  }
  return warmPagePromise;
}

export async function closeBrowser(): Promise<void> {
  if (ctxPromise) {
    const ctx = await ctxPromise.catch(() => null);
    if (ctx) await ctx.close().catch(() => {});
  }
  ctxPromise = null;
  warmPagePromise = null;
}

/**
 * Open a visible browser tab pointed at the IS24 search page so the user can
 * solve the captcha. Resolves when the apartment list is showing (title check)
 * or rejects on timeout. The persistent profile then has fresh cookies that
 * subsequent searchOncePlaywright() calls will reuse.
 */
export async function openBrowserForReauth(timeoutMs = 5 * 60 * 1000): Promise<void> {
  const ctx = await getContext();
  // Open in a new page so we don't disturb the warm page state.
  const page = await ctx.newPage();
  // Raise/restore the (likely minimized) Chromium window so the user actually
  // sees the captcha. This is the only flow that should require their attention.
  try {
    await page.bringToFront();
  } catch { /* best-effort */ }
  try {
    await page.goto(`https://www.immobilienscout24.de${SEARCH_BASE_PATH}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => /Wohnung mieten in Berlin/i.test(document.title), null, { timeout: timeoutMs });
  } finally {
    // Leave the page open in case user wants to verify; close it after a beat.
    setTimeout(() => { page.close().catch(() => {}); }, 2000);
  }
  // Reset the warm page so the next fetch uses a fresh one with new cookies.
  warmPagePromise = null;
}

/**
 * Build the search URL. Quirks discovered against the live site:
 *  - Including `pagesize=` triggers AWS WAF and returns 401/captcha. Omit it.
 *  - Including `pagenumber=1` is also flagged. Omit on page 1.
 *  - For page N>=2, `pagenumber=N` is fine.
 *  - Always include `enteredFrom=result_list` (matches what the page emits).
 */
function buildSearchPath(filters: ProfileFilters, opts: SearchUrlOpts): string {
  const params = serializeFilters(filters);
  params.set("sorting", String(opts.sort));
  if (opts.pageNumber > 1) params.set("pagenumber", String(opts.pageNumber));
  params.set("enteredFrom", "result_list");
  return `${SEARCH_BASE_PATH}?${params.toString()}`;
}

async function tryFetch(path: string): Promise<{ status: number; body: string }> {
  const page = await getWarmPage();
  return page.evaluate(async (p: string) => {
    const r = await fetch(p, { method: "GET", headers: { accept: "application/json" }, credentials: "include" });
    return { status: r.status, body: await r.text() };
  }, path);
}

export async function searchOncePlaywright(
  filters: ProfileFilters,
  opts: SearchUrlOpts,
): Promise<ParsedSearchResponse> {
  const path = buildSearchPath(filters, opts);

  // Up to one retry: if the cached browser/page got closed since last tick,
  // resetBrowser() and try one more time before bubbling NETWORK_ERROR up.
  let result: { status: number; body: string };
  try {
    result = await tryFetch(path);
  } catch (err) {
    if (isContextClosedError(err)) {
      resetBrowser();
      try {
        result = await tryFetch(path);
      } catch (retryErr) {
        throw new IS24Error("NETWORK_ERROR", `browser unavailable: ${(retryErr as Error).message}`, retryErr);
      }
    } else {
      warmPagePromise = null;
      throw new IS24Error("NETWORK_ERROR", `in-page fetch crashed: ${(err as Error).message}`, err);
    }
  }

  if (result.status === 401) throw new IS24Error("SESSION_EXPIRED", "401 from IS24");
  if (result.status === 429) throw new IS24Error("RATE_LIMITED", "429 from IS24");
  if (result.status >= 500) throw new IS24Error("SERVER_ERROR", `${result.status} from IS24`);
  if (result.status >= 400) throw new IS24Error("SERVER_ERROR", `${result.status} from IS24`);
  if (/Ich bin kein Roboter/i.test(result.body)) throw new IS24Error("SESSION_EXPIRED", "captcha page returned");

  try {
    return parseSearchResponse(result.body);
  } catch (err) {
    throw new IS24Error("PARSE_ERROR", `parse failed: ${(err as Error).message}`, err);
  }
}
