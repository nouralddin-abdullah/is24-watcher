import { describe, it, expect, vi } from "vitest";
import { TokenBucket } from "../../src/notifier/rateLimiter.js";

describe("TokenBucket", () => {
  it("allows N immediate calls then waits", async () => {
    const clock = { now: 0, sleep: vi.fn((ms: number) => { clock.now += ms; return Promise.resolve(); }) };
    const bucket = new TokenBucket({ capacity: 5, refillMs: 5000, now: () => clock.now, sleep: clock.sleep });
    for (let i = 0; i < 5; i++) await bucket.take();
    expect(clock.sleep).not.toHaveBeenCalled();
    await bucket.take();
    expect(clock.sleep).toHaveBeenCalled();
  });
});
