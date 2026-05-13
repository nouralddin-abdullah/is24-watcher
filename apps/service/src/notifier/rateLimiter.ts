export interface TokenBucketOpts {
  capacity: number;
  refillMs: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export class TokenBucket {
  private tokens: number;
  private lastRefill: number;
  constructor(private readonly opts: TokenBucketOpts) {
    this.tokens = opts.capacity;
    this.lastRefill = (opts.now ?? Date.now)();
  }

  async take(): Promise<void> {
    const now = (this.opts.now ?? Date.now)();
    const sleep = this.opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const elapsed = now - this.lastRefill;
    if (elapsed >= this.opts.refillMs) {
      this.tokens = this.opts.capacity;
      this.lastRefill = now;
    }
    if (this.tokens > 0) { this.tokens--; return; }
    const waitMs = this.opts.refillMs - elapsed;
    await sleep(waitMs);
    this.tokens = this.opts.capacity - 1;
    this.lastRefill = (this.opts.now ?? Date.now)();
  }
}
