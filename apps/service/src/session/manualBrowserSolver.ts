import type { IS24Cookie } from "@is24/shared-types";
import type { SolverResult, SolverStrategy } from "./solverStrategy.js";

export class ManualBrowserSolver implements SolverStrategy {
  readonly name = "manual";
  private pending: { resolve: (r: SolverResult) => void; reject: (e: Error) => void } | null = null;

  acquire(): Promise<SolverResult> {
    if (this.pending) return Promise.reject(new Error("reauth already in progress"));
    return new Promise((resolve, reject) => {
      this.pending = { resolve, reject };
    });
  }

  complete(cookies: IS24Cookie[], userAgent: string): void {
    if (!this.pending) throw new Error("no reauth in progress");
    this.pending.resolve({ cookies, userAgent });
    this.pending = null;
  }

  cancel(reason = "cancelled by user"): void {
    if (!this.pending) return;
    this.pending.reject(new Error(reason));
    this.pending = null;
  }

  isInProgress(): boolean { return this.pending !== null; }
}
