import type { Profile } from "@is24/shared-types";
import type { TickResult } from "./runTick.js";

export type TickFn = (profile: Profile) => Promise<TickResult>;

export interface SchedulerOpts { jitterPct?: number; minIntervalMinutes?: number; }

export class Scheduler {
  private readonly timers = new Map<number, NodeJS.Timeout>();
  constructor(private readonly tick: TickFn, private readonly opts: SchedulerOpts = {}) {}

  start(profile: Profile): void {
    if (!profile.enabled) return;
    const min = this.opts.minIntervalMinutes ?? 5;
    if (profile.intervalMinutes < min) throw new Error(`interval below minimum (${min} min)`);
    this.stop(profile.id);
    this.timers.set(profile.id, this.schedule(profile));
  }

  stop(id: number): void {
    const t = this.timers.get(id);
    if (t) { clearTimeout(t); this.timers.delete(id); }
  }

  stopAll(): void { for (const id of this.timers.keys()) this.stop(id); }

  async runNow(profile: Profile): Promise<TickResult> { return this.tick(profile); }

  private schedule(profile: Profile): NodeJS.Timeout {
    const baseMs = profile.intervalMinutes * 60 * 1000;
    const jitter = (this.opts.jitterPct ?? 10) / 100;
    const wait = Math.max(1000, baseMs * (1 + (Math.random() * 2 - 1) * jitter));
    return setTimeout(async () => {
      try { await this.tick(profile); } catch { /* swallow; tick is responsible for its own logging */ }
      if (this.timers.has(profile.id)) this.timers.set(profile.id, this.schedule(profile));
    }, wait);
  }
}
