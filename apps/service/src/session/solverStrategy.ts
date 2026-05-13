import type { IS24Cookie } from "@is24/shared-types";

export interface SolverResult { cookies: IS24Cookie[]; userAgent: string; }

export interface SolverStrategy {
  readonly name: string;
  acquire(): Promise<SolverResult>;
}
