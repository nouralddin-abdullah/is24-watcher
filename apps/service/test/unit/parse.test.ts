import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseSearchResponse } from "../../src/fetcher/parse.js";

const RAW = readFileSync(join(__dirname, "../fixtures/is24-page1.json"), "utf8");

describe("parseSearchResponse", () => {
  it("returns 20 listings + paging info", () => {
    const out = parseSearchResponse(RAW);
    expect(out.listings.length).toBe(20);
    expect(out.paging.pageNumber).toBe(1);
    expect(out.paging.pageSize).toBe(20);
    expect(out.paging.numberOfHits).toBeGreaterThan(0);
    expect(typeof out.paging.numberOfPages).toBe("number");
  });

  it("the first listing has the fields we expect", () => {
    const { listings } = parseSearchResponse(RAW);
    const first = listings[0]!;
    expect(first.id).toMatch(/^\d+$/);
    expect(first.url).toBe(`https://www.immobilienscout24.de/expose/${first.id}`);
    expect(first.price).toBeGreaterThan(0);
    expect(first.livingSpace).toBeGreaterThan(0);
    expect(first.rooms).toBeGreaterThan(0);
    expect(first.address.city).toBeTruthy();
  });

  it("extracts modificationDate when present", () => {
    const { listings } = parseSearchResponse(RAW);
    expect(listings.some((l) => l.modificationDate || l.publishDate)).toBe(true);
  });

  it("paging.nextHref is null on the last page", () => {
    const fakeLast = JSON.stringify({
      searchResponseModel: {
        "resultlist.resultlist": {
          paging: { pageNumber: 99, pageSize: 20, numberOfPages: 99, numberOfHits: 0, numberOfListings: 0 },
          resultlistEntries: [{ resultlistEntry: [] }],
        },
      },
    });
    expect(parseSearchResponse(fakeLast).paging.nextHref).toBeNull();
  });

  it("throws on malformed top-level shape", () => {
    expect(() => parseSearchResponse("{}")).toThrow();
  });
});
