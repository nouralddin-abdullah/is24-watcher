import { describe, it, expect } from "vitest";
import { serializeFilters, buildSearchUrl } from "../../src/filters/serialize.js";
import type { ProfileFilters } from "@is24/shared-types";

const base: ProfileFilters = {
  geocodes: ["1276003001"],
  price: { min: 59, max: 499 },
  pricetype: "rentpermonth",
};

describe("serializeFilters", () => {
  it("emits price range and pricetype", () => {
    const s = serializeFilters(base);
    expect(s.get("price")).toBe("59.0-499.0");
    expect(s.get("pricetype")).toBe("rentpermonth");
    expect(s.get("geocodes")).toBe("1276003001");
  });

  it("formats open-ended ranges", () => {
    expect(serializeFilters({ ...base, price: { max: 499 } }).get("price")).toBe("-499.0");
    expect(serializeFilters({ ...base, price: { min: 1000 } }).get("price")).toBe("1000.0-");
  });

  it("comma-joins geocodes and array filters", () => {
    const s = serializeFilters({
      ...base,
      geocodes: ["1276003001", "1276004001"],
      equipment: ["balcony", "builtinkitchen"],
      apartmenttype: ["apartment", "loft"],
    });
    expect(s.get("geocodes")).toBe("1276003001,1276004001");
    expect(s.get("equipment")).toBe("balcony,builtinkitchen");
    expect(s.get("apartmenttype")).toBe("apartment,loft");
  });

  it("omits empty fields", () => {
    const s = serializeFilters(base);
    expect(s.has("rooms")).toBe(false);
    expect(s.has("equipment")).toBe(false);
  });

  it("emits boolean flags only when true", () => {
    const s = serializeFilters({ ...base, noprovision: true, newbuilding: false });
    expect(s.get("noprovision")).toBe("true");
    expect(s.has("newbuilding")).toBe(false);
  });

  it("realestatetype is fixed to apartmentrent in v1", () => {
    const s = serializeFilters(base);
    expect(s.get("realestatetype")).toBe("apartmentrent");
  });
});

describe("buildSearchUrl", () => {
  it("builds the full URL with sorting + pagination", () => {
    const url = buildSearchUrl(base, { sort: 2, pageNumber: 1, pageSize: 50 });
    expect(url).toContain("https://www.immobilienscout24.de/Suche/de/berlin/berlin/wohnung-mieten?");
    expect(url).toContain("price=59.0-499.0");
    expect(url).toContain("sorting=2");
    expect(url).toContain("pagenumber=1");
    expect(url).toContain("pagesize=50");
  });
});
