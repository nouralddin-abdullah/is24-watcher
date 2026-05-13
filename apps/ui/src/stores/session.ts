import { create } from "zustand";
import type { SessionState, WSEvent } from "@is24/shared-types";

interface UiSessionState {
  session: SessionState | null;
  lastEvent: WSEvent | null;
  recentEvents: WSEvent[]; // capped at 50
  setSession: (s: SessionState | null) => void;
  pushEvent: (e: WSEvent) => void;
}

export const useSessionStore = create<UiSessionState>((set) => ({
  session: null,
  lastEvent: null,
  recentEvents: [],
  setSession: (s) => set({ session: s }),
  pushEvent: (e) => set((st) => ({
    lastEvent: e,
    recentEvents: [e, ...st.recentEvents].slice(0, 50),
  })),
}));
