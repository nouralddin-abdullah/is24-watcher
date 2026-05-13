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

async function getContext(): Promise<BrowserContext> {
  if (!initOpts) throw new Error("call configureBrowser() before fetching");
  if (!ctxPromise) {
    ctxPromise = chromium.launchPersistentContext(initOpts.profileDir, {
      headless: initOpts.headless,
      viewport: { width: 1280, height: 800 },
      args: ["--disable-blink-features=AutomationControlled"],
    });
  }
  return ctxPromise;
}

async function getWarmPage(): Promise<Page> {
  if (!warmPagePromise) {
    warmPagePromise = (async () => {
      const ctx = await getContext();
      const existing = ctx.pages();
      const page = existing.length > 0 ? existing[0]! : await ctx.newPage();
      // Make sure we are on the IS24 origin so relative-path fetches go to the right host.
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

export async function searchOncePlaywright(
  filters: ProfileFilters,
  opts: SearchUrlOpts,
): Promise<ParsedSearchResponse> {
  const path = buildSearchPath(filters, opts);
  let page: Page;
  try {
    page = await getWarmPage();
  } catch (err) {
    throw new IS24Error("NETWORK_ERROR", `cannot open browser: ${(err as Error).message}`, err);
  }

  let result: { status: number; body: string };
  try {
    result = await page.evaluate(async (p: string) => {
      const r = await fetch(p, { method: "GET", headers: { accept: "application/json" }, credentials: "include" });
      return { status: r.status, body: await r.text() };
    }, path);
  } catch (err) {
    // Page or browser crashed — drop the warm page so we recover next time.
    warmPagePromise = null;
    throw new IS24Error("NETWORK_ERROR", `in-page fetch crashed: ${(err as Error).message}`, err);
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
