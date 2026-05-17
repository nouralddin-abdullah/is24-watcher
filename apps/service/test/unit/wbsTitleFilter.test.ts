/**
 * Regression test for the WBS title-detection regex inside runTick.
 *
 * The IS24 API has no per-listing structured WBS field, so we fall back to
 * title matching. False positives drop listings the user wanted — these
 * cases pin the regex down to four real-world samples from the fixture.
 *
 * The regexes are mirrored here (rather than imported) because they're
 * inline inside runTick.ts. If runTick changes, update both places.
 */
import { describe, it, expect } from "vitest";

const WBS_NEGATION_RE = /(ohne|kein(?:e[mnr]?)?|nicht|no)\s+WBS|WBS\s*[-‐]?\s*frei|WBS\s*nicht/i;
const WBS_POSITIVE_RES: RegExp[] = [
  /\bWBS[\s\S]{0,40}\b(erforderlich|nötig|notwendig|pflicht|benötigt|zwingend|gefordert|erf\.?)\b/i,
  /\bmit\s+WBS\b/i,
  /\bnur\s+(?:mit|für)\s+WBS\b/i,
  /\bfür\s+(?:\d+er[\s,\-]*(?:und|oder|bzw\.?)?\s*)*WBS/i,
  /\bWBS-?pflichtig\b/i,
  /\bWBS-?Inhaber\b/i,
  /\bWBS\s*\d/i,
  /\bWBS-Schein\b/i,
];
const looksWbs = (title: string): boolean => {
  if (WBS_NEGATION_RE.test(title)) return false;
  return WBS_POSITIVE_RES.some((re) => re.test(title));
};

describe("WBS title filter — positive (drop)", () => {
  it.each([
    "WBS 60+ zwingend erforderlich!",
    "Schöne 3-Zimmerwohnung mit WBS",
    "WBS 160-220 oder einkommensabhängige Vermietung",
    "Helle 2-Zimmer Wohnung im 5. OG mit Balkon in Berlin-Moabit - WBS 60+ zwingend erforderlich!",
    "WBS-pflichtig",
    "Nur mit WBS",
    "WBS-Schein erforderlich",
    "Südseitig gelegene Neubauwohnung im Erstbezug für 160er-, 180er- oder 220er WBS-Inhaber",
    "für WBS-Inhaber",
    "Wohnung für 160er WBS",
  ])("drops: %s", (title) => {
    expect(looksWbs(title)).toBe(true);
  });
});

describe("WBS title filter — negation / unrelated (keep)", () => {
  it.each([
    "kein WBS erforderlich",
    "WBS-frei!",
    "WBS frei",
    "ohne WBS",
    "Ohne WBS",
    "Schöne 3-Zimmerwohnung",
    "Helle 1-Zimmer-Wohnung mit Balkon",
  ])("keeps: %s", (title) => {
    expect(looksWbs(title)).toBe(false);
  });
});
