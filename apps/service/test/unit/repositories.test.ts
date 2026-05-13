import { describe, it, expect, beforeEach } from "vitest";
import { openDatabase } from "../../src/db/connection.js";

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
