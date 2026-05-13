import { describe, it, expect } from "vitest";
import { searchOnce } from "../../src/fetcher/fetch.js";
import { startFakeIs24 } from "./fakeIs24.js";
import { IS24Error } from "../../src/fetcher/errors.js";

const BASE_FILTERS = { geocodes: ["1276003001"], price: { max: 499 }, pricetype: "rentpermonth" as const };
const COOKIES = [{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }];
const UA = "Mozilla/5.0 (TestRunner)";

describe("searchOnce", () => {
  it("happy path: 200 JSON returns ParsedSearchResponse", async () => {
    const fake = await startFakeIs24([{ status: 200 }]);
    try {
      const out = await searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url });
      expect(out.listings.length).toBe(20);
    } finally { await fake.close(); }
  });

  it("401 is classified as SESSION_EXPIRED", async () => {
    const fake = await startFakeIs24([{ status: 401, body: "<html><title>Ich bin kein Roboter</title></html>", contentType: "text/html" }]);
    try {
      await expect(searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url }))
        .rejects.toMatchObject({ kind: "SESSION_EXPIRED" });
    } finally { await fake.close(); }
  });

  it("HTML with 'Ich bin kein Roboter' on 200 is also SESSION_EXPIRED", async () => {
    const fake = await startFakeIs24([{ status: 200, body: "<html><title>Ich bin kein Roboter</title></html>", contentType: "text/html" }]);
    try {
      await expect(searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url }))
        .rejects.toMatchObject({ kind: "SESSION_EXPIRED" });
    } finally { await fake.close(); }
  });

  it("429 is RATE_LIMITED", async () => {
    const fake = await startFakeIs24([{ status: 429 }]);
    try {
      await expect(searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url }))
        .rejects.toMatchObject({ kind: "RATE_LIMITED" });
    } finally { await fake.close(); }
  });

  it("5xx is SERVER_ERROR", async () => {
    const fake = await startFakeIs24([{ status: 502, body: "bad gateway", contentType: "text/plain" }]);
    try {
      await expect(searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url }))
        .rejects.toMatchObject({ kind: "SERVER_ERROR" });
    } finally { await fake.close(); }
  });

  it("invalid JSON 200 is PARSE_ERROR", async () => {
    const fake = await startFakeIs24([{ status: 200, body: "not json", contentType: "application/json" }]);
    try {
      await expect(searchOnce(BASE_FILTERS, { sort: 2, pageNumber: 1, pageSize: 20 }, { cookies: COOKIES, userAgent: UA, baseUrlOverride: fake.url }))
        .rejects.toMatchObject({ kind: "PARSE_ERROR" });
    } finally { await fake.close(); }
  });
});
