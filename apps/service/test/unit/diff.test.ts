import { describe, it, expect } from "vitest";
import { computeDiff } from "../../src/diff/diff.js";
import type { ListingSlim } from "@is24/shared-types";

const mk = (over: Partial<ListingSlim>): ListingSlim => ({
  id: "1", title: "x", type: "search:ApartmentRent", price: 400, currency: "EUR",
  livingSpace: 30, rooms: 1, address: {}, url: "https://x", ...over,
});

describe("computeDiff", () => {
  it("brand-new listing emits NEW", () => {
    const out = computeDiff([mk({ id: "1" })], new Map());
    expect(out).toHaveLength(1);
    expect(out[0]!.kind).toBe("new");
  });

  it("seen listing with same price + modification emits UNCHANGED", () => {
    const seen = new Map([["1", { lastPrice: 400, lastModification: "2026-05-13T12:00:00Z" }]]);
    const out = computeDiff([mk({ id: "1", price: 400, modificationDate: "2026-05-13T12:00:00Z" })], seen);
    expect(out[0]!.kind).toBe("unchanged");
  });

  it("price change >= 1€ emits UPDATED", () => {
    const seen = new Map([["1", { lastPrice: 400, lastModification: "2026-05-13T12:00:00Z" }]]);
    const out = computeDiff([mk({ id: "1", price: 410, modificationDate: "2026-05-13T12:00:00Z" })], seen);
    expect(out[0]!.kind).toBe("updated");
    expect(out[0]!.previous?.price).toBe(400);
  });

  it("price change < 1€ stays UNCHANGED (avoid floating noise)", () => {
    const seen = new Map([["1", { lastPrice: 400, lastModification: "2026-05-13T12:00:00Z" }]]);
    const out = computeDiff([mk({ id: "1", price: 400.5, modificationDate: "2026-05-13T12:00:00Z" })], seen);
    expect(out[0]!.kind).toBe("unchanged");
  });

  it("modificationDate change emits UPDATED", () => {
    const seen = new Map([["1", { lastPrice: 400, lastModification: "2026-05-13T12:00:00Z" }]]);
    const out = computeDiff([mk({ id: "1", price: 400, modificationDate: "2026-05-13T14:00:00Z" })], seen);
    expect(out[0]!.kind).toBe("updated");
  });

  it("mixed inputs emit one event per listing in order", () => {
    const seen = new Map([["2", { lastPrice: 500, lastModification: null }]]);
    const out = computeDiff([mk({ id: "1" }), mk({ id: "2", price: 500 })], seen);
    expect(out.map((e) => e.kind)).toEqual(["new", "unchanged"]);
  });
});
