import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ProfileOrderState {
  order: number[]; // profile ids in display order
  setOrder: (ids: number[]) => void;
  /** Initialize order from API if local order is empty or missing new ids. */
  mergeWithApi: (apiIds: number[]) => void;
}

export const useProfileOrderStore = create<ProfileOrderState>()(
  persist(
    (set, get) => ({
      order: [],
      setOrder: (ids) => set({ order: ids }),
      mergeWithApi: (apiIds) => {
        const current = get().order;
        // Keep existing order; append any new ids from API; drop stale ids
        const currentSet = new Set(current);
        const apiSet = new Set(apiIds);
        const merged = [
          ...current.filter((id) => apiSet.has(id)),
          ...apiIds.filter((id) => !currentSet.has(id)),
        ];
        set({ order: merged });
      },
    }),
    {
      name: "is24-profile-order",
    }
  )
);
