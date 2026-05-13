import type { DiffEvent, ListingSlim } from "@is24/shared-types";

export interface PrevSnapshot {
  lastPrice: number | null;
  lastModification: string | null;
}

const PRICE_NOISE_EUR = 1;

export function computeDiff(fresh: ListingSlim[], seen: Map<string, PrevSnapshot>): DiffEvent[] {
  const out: DiffEvent[] = [];
  for (const listing of fresh) {
    const prev = seen.get(listing.id);
    if (!prev) {
      out.push({ kind: "new", listing });
      continue;
    }
    const priceChanged = prev.lastPrice !== null && Math.abs((listing.price ?? 0) - prev.lastPrice) >= PRICE_NOISE_EUR;
    const modChanged = !!(prev.lastModification && listing.modificationDate && listing.modificationDate !== prev.lastModification);
    if (priceChanged || modChanged) {
      out.push({
        kind: "updated",
        listing,
        previous: { price: prev.lastPrice ?? undefined, modificationDate: prev.lastModification ?? undefined },
      });
    } else {
      out.push({ kind: "unchanged", listing });
    }
  }
  return out;
}
