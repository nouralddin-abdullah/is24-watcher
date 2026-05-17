import { useState, useCallback, useRef, useEffect } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/cn";
import { BERLIN_CITY, BERLIN_BOROUGHS } from "@/data/berlinGeocodes";
import {
  normalize,
  highlight,
  TreeCheckbox,
  PillsRow,
  BoroughRow,
} from "@/components/LocationTree.helpers";

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface LocationTreeProps {
  value: string[];
  onChange: (next: string[]) => void;
  className?: string;
}

// ---------------------------------------------------------------------------
// LocationTree
// ---------------------------------------------------------------------------

export function LocationTree({ value, onChange, className }: LocationTreeProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedBoroughs, setExpandedBoroughs] = useState<Set<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const citySelected = value.includes(BERLIN_CITY.id);
  const normalizedValue = normalize(value);

  // Auto-expand boroughs that contain search matches
  useEffect(() => {
    if (!searchQuery) return;
    const q = searchQuery.toLocaleLowerCase("de-DE");
    setExpandedBoroughs((prev) => {
      const next = new Set(prev);
      for (const b of BERLIN_BOROUGHS) {
        if (
          b.name.toLocaleLowerCase("de-DE").includes(q) ||
          b.ortsteile.some((o) => o.name.toLocaleLowerCase("de-DE").includes(q))
        ) {
          next.add(b.id);
        }
      }
      return next;
    });
  }, [searchQuery]);

  const handleCityToggle = useCallback(() => {
    onChange(citySelected ? [] : [BERLIN_CITY.id]);
  }, [citySelected, onChange]);

  const toggleBorough = useCallback((boroughId: string) => {
    setExpandedBoroughs((prev) => {
      const next = new Set(prev);
      next.has(boroughId) ? next.delete(boroughId) : next.add(boroughId);
      return next;
    });
  }, []);

  // Search filtering
  const q = searchQuery.toLocaleLowerCase("de-DE");
  const filteredBoroughs = searchQuery
    ? BERLIN_BOROUGHS.filter(
        (b) =>
          b.name.toLocaleLowerCase("de-DE").includes(q) ||
          b.ortsteile.some((o) => o.name.toLocaleLowerCase("de-DE").includes(q))
      )
    : BERLIN_BOROUGHS;

  const matchCount = searchQuery
    ? filteredBoroughs.reduce((acc, b) => {
        const bMatch = b.name.toLocaleLowerCase("de-DE").includes(q) ? 1 : 0;
        const childMatches = b.ortsteile.filter((o) => o.name.toLocaleLowerCase("de-DE").includes(q)).length;
        return acc + bMatch + childMatches;
      }, 0)
    : 0;

  // Arrow-key navigation between focusable tree elements
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const focusable = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[role="checkbox"], button:not([tabindex="-1"])')
    );
    const idx = focusable.indexOf(document.activeElement as HTMLElement);
    if (idx === -1) return;
    const nextIdx = e.key === "ArrowDown" ? idx + 1 : idx - 1;
    const target = focusable[nextIdx];
    if (target) {
      e.preventDefault();
      target.focus();
    }
  }, []);

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card text-card-foreground shadow-sm flex flex-col",
        className
      )}
      onKeyDown={handleKeyDown}
    >
      {/* ── Search bar ─────────────────────────────────────────────────────── */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            ref={searchRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Bezirke or Ortsteile…"
            className="pl-8 h-8 text-sm"
            aria-label="Search locations"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {searchQuery && (
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            Showing {matchCount} match{matchCount !== 1 ? "es" : ""}
          </p>
        )}
      </div>

      {/* ── Selected pills ─────────────────────────────────────────────────── */}
      <PillsRow value={normalizedValue} onChange={onChange} />

      {/* ── Empty-state warning ────────────────────────────────────────────── */}
      {normalizedValue.length === 0 && !searchQuery && (
        <div className="mx-3 mt-1 mb-1 rounded-md bg-amber-500/10 border border-amber-500/20 px-3 py-1.5">
          <p className="text-xs text-amber-600 dark:text-amber-400">
            A location is required by the IS24 API. Please select at least one area.
          </p>
        </div>
      )}

      {/* ── Scrollable tree ────────────────────────────────────────────────── */}
      {/* Plain overflow-y-auto rather than Radix ScrollArea: Radix's Viewport
          needs a definite height to scroll, and max-h alone doesn't give one —
          expanded boroughs would clip silently instead of scrolling. */}
      <div className="max-h-[480px] overflow-y-auto">
        <div className="px-2 py-2 space-y-0.5">

          {/* City-level checkbox */}
          <label className="flex items-center gap-2.5 rounded-md px-2 py-2 hover:bg-accent/50 transition-colors cursor-pointer">
            <TreeCheckbox
              checked={citySelected ? "checked" : "unchecked"}
              onCheckedChange={handleCityToggle}
            />
            <span className="text-sm font-semibold leading-none">
              Berlin{" "}
              <span className="font-normal text-muted-foreground">(whole city)</span>
            </span>
          </label>

          {/* Divider */}
          <div className="flex items-center gap-2 px-2 py-1.5">
            <Separator className="flex-1" />
            <span
              className={cn(
                "text-[10px] uppercase tracking-wider font-medium whitespace-nowrap transition-colors duration-200",
                citySelected ? "text-muted-foreground/40" : "text-muted-foreground/70"
              )}
            >
              or pick boroughs / Ortsteile
            </span>
            <Separator className="flex-1" />
          </div>

          {/* Borough rows */}
          {filteredBoroughs.length > 0 ? (
            filteredBoroughs.map((borough) => (
              <BoroughRow
                key={borough.id}
                borough={borough}
                value={normalizedValue}
                onChange={onChange}
                isOpen={expandedBoroughs.has(borough.id)}
                onToggleOpen={() => toggleBorough(borough.id)}
                searchQuery={searchQuery}
                citySelected={citySelected}
              />
            ))
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground italic text-center">
              No boroughs or Ortsteile match &quot;{searchQuery}&quot;
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
