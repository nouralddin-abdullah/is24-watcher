import { chromium } from "playwright";
import { resolve } from "node:path";

const profileDir = resolve("../../.chrome-profile");
console.log("profile dir:", profileDir);

const ctx = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1280, height: 800 },
  args: ["--disable-blink-features=AutomationControlled"],
});

try {
  const page = await ctx.newPage();
  console.log("opening search URL — solve captcha if shown, then come back to terminal...");
  await page.goto("https://www.immobilienscout24.de/Suche/de/berlin/berlin/wohnung-mieten?price=59.0-499.0&pricetype=rentpermonth", { waitUntil: "domcontentloaded" });

  console.log("waiting up to 5 minutes for the apartment list to load (title check)...");
  await page.waitForFunction(() => /Wohnung mieten in Berlin/i.test(document.title), null, { timeout: 5 * 60 * 1000 });
  console.log("session established. Waiting 3s for hydration, then fetching JSON via in-page fetch()...");
  await page.waitForTimeout(3000);

  // Method A: in-page fetch with EXACT URL that worked during initial investigation (no pagenumber/pagesize)
  const apiResult = await page.evaluate(async () => {
    const r = await fetch("/Suche/de/berlin/berlin/wohnung-mieten?price=59.0-499.0&pricetype=rentpermonth&sorting=2&enteredFrom=result_list", {
      method: "GET",
      headers: { accept: "application/json" },
      credentials: "include",
    });
    const text = await r.text();
    let listingCount = null;
    try {
      const json = JSON.parse(text);
      listingCount = json?.searchResponseModel?.["resultlist.resultlist"]?.resultlistEntries?.[0]?.resultlistEntry?.length ?? null;
    } catch {}
    return { status: r.status, contentType: r.headers.get("content-type"), len: text.length, listingCount, head: text.slice(0, 200) };
  });
  console.log("API FETCH RESULT:", JSON.stringify(apiResult, null, 2));

  // Method B (fallback): DOM scrape of the already-rendered page
  const domResult = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-obid]")];
    return {
      cardCount: cards.length,
      firstFive: cards.slice(0, 5).map((c) => ({
        obid: c.getAttribute("data-obid"),
        text: (c.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120),
      })),
    };
  });
  console.log("DOM SCRAPE RESULT:", JSON.stringify(domResult, null, 2));
} finally {
  await ctx.close();
}
