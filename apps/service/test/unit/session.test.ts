import { describe, it, expect } from "vitest";
import { openDatabase } from "../../src/db/connection.js";
import { SessionRepo } from "../../src/db/repositories/session.js";
import { SessionService } from "../../src/session/sessionService.js";
import { ManualBrowserSolver } from "../../src/session/manualBrowserSolver.js";

describe("SessionService", () => {
  it("getValidSession throws when status='expired'", async () => {
    const db = openDatabase(":memory:");
    const repo = new SessionRepo(db);
    const solver = new ManualBrowserSolver();
    const svc = new SessionService(repo, solver);
    await expect(svc.getValidSession()).rejects.toThrow(/expired/);
  });

  it("getValidSession returns cookies + UA when applied", async () => {
    const db = openDatabase(":memory:");
    const repo = new SessionRepo(db);
    repo.applyCookies([{ name: "aws-waf-token", value: "x", domain: ".immobilienscout24.de", path: "/" }], "UA");
    const svc = new SessionService(repo, new ManualBrowserSolver());
    const got = await svc.getValidSession();
    expect(got.cookies[0]!.name).toBe("aws-waf-token");
    expect(got.userAgent).toBe("UA");
  });

  it("acquire() via ManualBrowserSolver resolves when complete() is called", async () => {
    const solver = new ManualBrowserSolver();
    const p = solver.acquire();
    solver.complete([{ name: "a", value: "b", domain: ".immobilienscout24.de", path: "/" }], "UA");
    const got = await p;
    expect(got.userAgent).toBe("UA");
  });
});
