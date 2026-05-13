import type { SessionRepo } from "../db/repositories/session.js";
import type { SolverStrategy } from "./solverStrategy.js";
import type { IS24Cookie } from "@is24/shared-types";

export class SessionService {
  constructor(private readonly repo: SessionRepo, private readonly solver: SolverStrategy) {}

  async getValidSession(): Promise<{ cookies: IS24Cookie[]; userAgent: string }> {
    const state = this.repo.read();
    if (state.status !== "ok" || !state.userAgent) throw new Error("session expired or missing");
    return { cookies: this.repo.getCookies(), userAgent: state.userAgent };
  }

  expire(): void { this.repo.expire(); }

  beginReauth(): { promise: Promise<{ cookies: IS24Cookie[]; userAgent: string }> } {
    this.repo.setStatus("reauth_in_progress");
    const promise = this.solver.acquire().then((r) => {
      this.repo.applyCookies(r.cookies, r.userAgent);
      return r;
    }, (err) => {
      this.repo.expire();
      throw err;
    });
    return { promise };
  }
}
