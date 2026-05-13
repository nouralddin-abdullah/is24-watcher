import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const reauth = JSON.parse(readFileSync("../../reauth.json", "utf8"));

function normalizeCookie(c) {
  const out = {
    name: c.name, value: c.value, domain: c.domain, path: c.path,
    httpOnly: c.httpOnly ?? false, secure: c.secure ?? false,
  };
  if (typeof c.expirationDate === "number") out.expires = Math.floor(c.expirationDate);
  else if (typeof c.expires === "number") out.expires = Math.floor(c.expires);
  const ss = (c.sameSite ?? "").toLowerCase();
  if (ss === "strict") out.sameSite = "Strict";
  else if (ss === "lax") out.sameSite = "Lax";
  else if (ss === "none" || ss === "no_restriction") out.sameSite = "None";
  return out;
}

const browser = await chromium.launch({ headless: false });
try {
  const ctx = await browser.newContext({ userAgent: reauth.userAgent });
  await ctx.addCookies(reauth.cookies.map(normalizeCookie));
  const page = await ctx.newPage();

  const url = "https://www.immobilienscout24.de/Suche/de/berlin/berlin/wohnung-mieten?price=59.0-499.0&pricetype=rentpermonth&sorting=2&pagesize=5";

  // Method 1: page.goto with Accept header set via route override
  await page.route("**/*", (route) => {
    const headers = { ...route.request().headers(), accept: "application/json" };
    route.continue({ headers });
  });

  const resp = await page.goto(url, { waitUntil: "domcontentloaded" });
  console.log("HTTP", resp.status());
  const text = await resp.text();
  console.log("first 300 chars:", text.slice(0, 300));
} finally {
  await browser.close();
}
