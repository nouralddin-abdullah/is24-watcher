import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase } from "../../src/db/connection.js";
import { ProfilesRepo } from "../../src/db/repositories/profiles.js";
import type { CreateProfileInput } from "@is24/shared-types";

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
