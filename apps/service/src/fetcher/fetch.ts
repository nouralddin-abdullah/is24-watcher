import { request } from "undici";
import type { IS24Cookie, ProfileFilters } from "@is24/shared-types";
import { IS24Error } from "./errors.js";
import { buildSearchUrl, type SearchUrlOpts } from "../filters/serialize.js";
import { parseSearchResponse, type ParsedSearchResponse } from "./parse.js";

export interface SearchOptions {
  cookies: IS24Cookie[];
  userAgent: string;
  baseUrlOverride?: string;
  timeoutMs?: number;
}

function cookieHeader(cookies: IS24Cookie[]): string {
  return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

function looksLikeCaptcha(body: string): boolean {
  return /Ich bin kein Roboter/i.test(body);
}

export async function searchOnce(
  filters: ProfileFilters,
  opts: SearchUrlOpts,
  http: SearchOptions
): Promise<ParsedSearchResponse> {
  const url = http.baseUrlOverride
    ? `${http.baseUrlOverride}/?${new URL(buildSearchUrl(filters, opts)).search.slice(1)}`
    : buildSearchUrl(filters, opts);

  let res: Awaited<ReturnType<typeof request>>;
  try {
    res = await request(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        "accept-language": "de-DE,de;q=0.9,en;q=0.8",
        "user-agent": http.userAgent,
        referer: "https://www.immobilienscout24.de/",
        cookie: cookieHeader(http.cookies),
      },
      headersTimeout: http.timeoutMs ?? 15000,
      bodyTimeout: http.timeoutMs ?? 15000,
    });
  } catch (err) {
    throw new IS24Error("NETWORK_ERROR", `network: ${(err as Error).message}`, err);
  }

  const body = await res.body.text();

  if (res.statusCode === 401) {
    throw new IS24Error("SESSION_EXPIRED", "401 from IS24");
  }
  if (res.statusCode === 429) {
    throw new IS24Error("RATE_LIMITED", "429 from IS24");
  }
  if (res.statusCode >= 500) {
    throw new IS24Error("SERVER_ERROR", `${res.statusCode} from IS24`);
  }
  if (res.statusCode >= 400) {
    throw new IS24Error("SERVER_ERROR", `${res.statusCode} from IS24`);
  }
  if (looksLikeCaptcha(body)) {
    throw new IS24Error("SESSION_EXPIRED", "captcha page returned");
  }

  try {
    return parseSearchResponse(body);
  } catch (err) {
    throw new IS24Error("PARSE_ERROR", `parse failed: ${(err as Error).message}`, err);
  }
}
