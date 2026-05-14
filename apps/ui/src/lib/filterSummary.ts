import type { ProfileFilters } from "@is24/shared-types";
import { BERLIN_BOROUGHS, BERLIN_CITY } from "@/data/berlinGeocodes";

const BOROUGH_IDS = new Set(BERLIN_BOROUGHS.map((b) => b.id));
const BOROUGH_BY_ID = new Map(BERLIN_BOROUGHS.map((b) => [b.id, b]));

function summarizeLocation(geocodes: string[]): string {
  if (!geocodes || geocodes.length === 0) return "No location set";
  if (geocodes.includes(BERLIN_CITY.id)) return "Berlin";

  const boroughs: string[] = [];
  const ortsteile: string[] = [];

  for (const id of geocodes) {
    if (BOROUGH_IDS.has(id)) {
      const b = BOROUGH_BY_ID.get(id);
      if (b) boroughs.push(b.name);
    } else {
      // It's an Ortsteil
      ortsteile.push(id);
    }
  }

  const totalAreas = boroughs.length + ortsteile.length;

  if (ortsteile.length > 0) {
    return `Berlin · ${totalAreas} area${totalAreas !== 1 ? "s" : ""}`;
  }

  if (boroughs.length === 0) return "No location set";
  if (boroughs.length === 1) return `Berlin · ${boroughs[0]}`;
  if (boroughs.length <= 3) return `Berlin · ${boroughs.join(", ")}`;
  return `Berlin · ${boroughs.length} boroughs`;
}

function summarizeCriteria(f: ProfileFilters): string {
  const parts: string[] = [];

  // Price
  const hasMin = f.price?.min != null;
  const hasMax = f.price?.max != null;
  if (hasMin && hasMax) parts.push(`${f.price!.min}-${f.price!.max}€`);
  else if (hasMax) parts.push(`≤${f.price!.max}€`);
  else if (hasMin) parts.push(`≥${f.price!.min}€`);

  // Rooms
  const rMin = f.rooms?.min;
  const rMax = f.rooms?.max;
  if (rMin != null && rMax != null) parts.push(`${rMin}-${rMax}r`);
  else if (rMin != null) parts.push(`≥${rMin}r`);
  else if (rMax != null) parts.push(`≤${rMax}r`);

  // Living space
  const sMin = f.livingspace?.min;
  const sMax = f.livingspace?.max;
  if (sMin != null && sMax != null) parts.push(`${sMin}-${sMax}m²`);
  else if (sMin != null) parts.push(`≥${sMin}m²`);
  else if (sMax != null) parts.push(`≤${sMax}m²`);

  // Equipment — show up to 2 names + "N more"
  const eq = f.equipment ?? [];
  if (eq.length > 0) {
    const LABELS: Record<string, string> = {
      balcony: "balcony",
      garden: "garden",
      parking: "parking",
      builtinkitchen: "kitchen",
      passengerelevator: "lift",
      cellar: "cellar",
      guesttoilet: "guest WC",
      handicappedaccessible: "accessible",
    };
    const shown = eq.slice(0, 2).map((e) => `+${LABELS[e] ?? e}`);
    const rest = eq.length - shown.length;
    const eqStr = rest > 0 ? [...shown, `+${rest} more`].join(" ") : shown.join(" ");
    parts.push(eqStr);
  }

  return parts.length > 0 ? parts.join(" · ") : "Any";
}

/** Returns a 2-segment summary for sidebar display. */
export function summarizeFilters(f: ProfileFilters): { line1: string; line2: string } {
  return {
    line1: summarizeLocation(f.geocodes),
    line2: summarizeCriteria(f),
  };
}
