import { describe, it, expect, vi } from "vitest";
import { EventBus } from "../../src/eventBus/eventBus.js";

describe("EventBus", () => {
  it("delivers emitted events to all listeners", () => {
    const bus = new EventBus();
    const l1 = vi.fn(); const l2 = vi.fn();
    bus.subscribe(l1); bus.subscribe(l2);
    bus.emit({ type: "session.expired", at: new Date().toISOString() });
    expect(l1).toHaveBeenCalledOnce();
    expect(l2).toHaveBeenCalledOnce();
  });

  it("unsubscribe stops delivery", () => {
    const bus = new EventBus();
    const l = vi.fn();
    const off = bus.subscribe(l);
    off();
    bus.emit({ type: "log", level: "info", message: "x", at: new Date().toISOString() });
    expect(l).not.toHaveBeenCalled();
  });
});
