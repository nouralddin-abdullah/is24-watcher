import { describe, it, expect, vi } from "vitest";
import { Scheduler } from "../../src/scheduler/scheduler.js";

describe("Scheduler", () => {
  it("calls runTickFn after intervalMinutes (mocked clock)", async () => {
    vi.useFakeTimers();
    const runTickFn = vi.fn().mockResolvedValue({ counts: { new: 0, updated: 0, unchanged: 0 } });
    const sched = new Scheduler(runTickFn, { jitterPct: 0 });
    sched.start({ id: 1, intervalMinutes: 60, enabled: true } as any);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(runTickFn).toHaveBeenCalledTimes(1);
    sched.stop(1);
    vi.useRealTimers();
  });

  it("stop(id) cancels the timer", () => {
    vi.useFakeTimers();
    const runTickFn = vi.fn();
    const sched = new Scheduler(runTickFn, { jitterPct: 0 });
    sched.start({ id: 2, intervalMinutes: 5, enabled: true } as any);
    sched.stop(2);
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(runTickFn).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("runNow invokes runTickFn immediately", async () => {
    const runTickFn = vi.fn().mockResolvedValue({ counts: { new: 0, updated: 0, unchanged: 0 } });
    const sched = new Scheduler(runTickFn, { jitterPct: 0 });
    await sched.runNow({ id: 3, intervalMinutes: 60, enabled: true } as any);
    expect(runTickFn).toHaveBeenCalledOnce();
  });

  it("enforces a 5-minute minimum interval", () => {
    const sched = new Scheduler(vi.fn(), { jitterPct: 0 });
    expect(() => sched.start({ id: 4, intervalMinutes: 1, enabled: true } as any)).toThrow(/minimum/i);
  });
});
