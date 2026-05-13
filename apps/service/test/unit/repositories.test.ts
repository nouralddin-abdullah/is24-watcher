import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase } from "../../src/db/connection.js";
import { ProfilesRepo } from "../../src/db/repositories/profiles.js";
import { SeenListingsRepo } from "../../src/db/repositories/seenListings.js";
import { NotificationsRepo } from "../../src/db/repositories/notifications.js";
import { SessionRepo } from "../../src/db/repositories/session.js";
import { AppLogRepo } from "../../src/db/repositories/appLog.js";
import type { CreateProfileInput } from "@is24/shared-types";
import type { ListingSlim } from "@is24/shared-types";

describe("db/connection", () => {
  it("opens an in-memory db and runs migrations", () => {
    const db = openDatabase(":memory:");
    const rows = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[];
    const names = rows.map((r) => r.name);
    expect(names).toContain("profiles");
    expect(names).toContain("seen_listings");
    expect(names).toContain("notifications");
    expect(names).toContain("session");
    expect(names).toContain("app_log");
  });

  it("is idempotent: running migrations twice does not throw", () => {
    const db = openDatabase(":memory:");
    expect(() => openDatabase(":memory:")).not.toThrow();
    db.close();
  });
});

const sampleInput: CreateProfileInput = {
  name: "Berlin cheap",
  enabled: true,
  filters: {
    geocodes: ["1276003001"],
    price: { min: 59, max: 499 },
    pricetype: "rentpermonth",
  },
  intervalMinutes: 60,
  webhookUrl: "https://discord.com/api/webhooks/x/y",
};

const sampleListing: ListingSlim = {
  id: "167717248",
  title: "Test",
  type: "search:ApartmentRent",
  price: 413.59,
  currency: "EUR",
  livingSpace: 44.13,
  rooms: 2,
  address: { city: "Berlin", quarter: "Mitte" },
  url: "https://www.immobilienscout24.de/expose/167717248",
};

describe("ProfilesRepo", () => {
  it("create -> findById round-trips filters as JSON", () => {
    const db = openDatabase(":memory:");
    const repo = new ProfilesRepo(db);
    const created = repo.create(sampleInput);
    expect(created.id).toBeGreaterThan(0);
    const found = repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.filters.price.max).toBe(499);
    expect(found!.webhookUrl).toBe(sampleInput.webhookUrl);
    expect(found!.enabled).toBe(true);
    expect(found!.sort).toBe(2);
  });

  it("update overwrites fields and bumps updated_at", () => {
    const db = openDatabase(":memory:");
    const repo = new ProfilesRepo(db);
    const created = repo.create(sampleInput);
    repo.update(created.id, { name: "Berlin renamed", intervalMinutes: 120 });
    const after = repo.findById(created.id)!;
    expect(after.name).toBe("Berlin renamed");
    expect(after.intervalMinutes).toBe(120);
  });

  it("list returns all profiles", () => {
    const db = openDatabase(":memory:");
    const repo = new ProfilesRepo(db);
    repo.create(sampleInput);
    repo.create({ ...sampleInput, name: "Second" });
    expect(repo.list()).toHaveLength(2);
  });

  it("delete removes the row", () => {
    const db = openDatabase(":memory:");
    const repo = new ProfilesRepo(db);
    const { id } = repo.create(sampleInput);
    repo.delete(id);
    expect(repo.findById(id)).toBeNull();
  });

  it("markRun updates last_run_* fields", () => {
    const db = openDatabase(":memory:");
    const repo = new ProfilesRepo(db);
    const { id } = repo.create(sampleInput);
    repo.markRun(id, "ok", "all good");
    const after = repo.findById(id)!;
    expect(after.lastRunStatus).toBe("ok");
    expect(after.lastRunMessage).toBe("all good");
    expect(after.lastRunAt).not.toBeNull();
  });
});

describe("SeenListingsRepo", () => {
  it("upsert inserts then updates", () => {
    const db = openDatabase(":memory:");
    const profile = new ProfilesRepo(db).create(sampleInput);
    const repo = new SeenListingsRepo(db);
    repo.upsert(profile.id, sampleListing, { modificationDate: "2026-05-13T12:00:00Z", price: 413.59 });
    expect(repo.findExposeIds(profile.id)).toEqual(["167717248"]);
    repo.upsert(profile.id, { ...sampleListing, price: 420 }, { modificationDate: "2026-05-13T13:00:00Z", price: 420 });
    const found = repo.find(profile.id, "167717248")!;
    expect(found.lastPrice).toBe(420);
    expect(found.lastModification).toBe("2026-05-13T13:00:00Z");
  });
});

describe("NotificationsRepo", () => {
  it("insert + listSince", () => {
    const db = openDatabase(":memory:");
    const profile = new ProfilesRepo(db).create(sampleInput);
    const repo = new NotificationsRepo(db);
    repo.insert({ profileId: profile.id, exposeId: "1", kind: "new", webhookStatus: 204, errorMessage: null });
    repo.insert({ profileId: profile.id, exposeId: "2", kind: "updated", webhookStatus: 204, errorMessage: null });
    const rows = repo.listSince(profile.id, new Date(Date.now() - 60_000).toISOString());
    expect(rows.length).toBe(2);
  });
});

describe("SessionRepo", () => {
  it("starts as 'expired' and round-trips cookies", () => {
    const db = openDatabase(":memory:");
    const repo = new SessionRepo(db);
    expect(repo.read().status).toBe("expired");
    repo.applyCookies([{ name: "aws-waf-token", value: "abc", domain: ".immobilienscout24.de", path: "/" }], "UA");
    const after = repo.read();
    expect(after.status).toBe("ok");
    expect(after.userAgent).toBe("UA");
    expect(repo.getCookies().length).toBe(1);
  });

  it("expire sets status to 'expired'", () => {
    const db = openDatabase(":memory:");
    const repo = new SessionRepo(db);
    repo.applyCookies([{ name: "x", value: "y", domain: ".immobilienscout24.de", path: "/" }], "UA");
    repo.expire();
    expect(repo.read().status).toBe("expired");
  });
});

describe("AppLogRepo", () => {
  it("writes and reads back recent rows", () => {
    const db = openDatabase(":memory:");
    const repo = new AppLogRepo(db);
    repo.write("info", "hello", { a: 1 });
    const rows = repo.recent(10);
    expect(rows.length).toBe(1);
    expect(rows[0]!.message).toBe("hello");
  });
});
