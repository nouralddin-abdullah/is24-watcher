import type { WSEvent } from "@is24/shared-types";

export type Listener = (e: WSEvent) => void;

export class EventBus {
  private readonly listeners = new Set<Listener>();
  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  emit(e: WSEvent): void {
    for (const l of this.listeners) {
      try { l(e); } catch { /* listeners must not break the bus */ }
    }
  }
}
