/**
 * LocationTree internal sub-components and pure helpers.
 * Kept in a separate file to hold LocationTree.tsx under 350 LOC.
 */
import React, { useState, useCallback } from "react";
import { ChevronDown, ChevronRight, X, Minus } from "lucide-react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { BERLIN_CITY, BERLIN_BOROUGHS, type Borough } from "@/data/berlinGeocodes";

// ---------------------------------------------------------------------------
// Shared types (re-exported)
// ---------------------------------------------------------------------------

export type CheckState = "checked" | "unchecked" | "indeterminate";

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

const allOrtsteilIds = new Set(
  BERLIN_BOROUGHS.flatMap((b) => b.ortsteile.map((o) => o.id))
);
const allBoroughIds = new Set(BERLIN_BOROUGHS.map((b) => b.id));

/** Drop unknown IDs; if a borough id is present, remove redundant Ortsteil ids of that borough. */
export function normalize(raw: string[]): string[] {
  const known = raw.filter(
    (id) => id === BERLIN_CITY.id || allBoroughIds.has(id) || allOrtsteilIds.has(id)
  );
  const set = new Set(known);
  for (const b of BERLIN_BOROUGHS) {
    if (set.has(b.id)) {
      for (const o of b.ortsteile) set.delete(o.id);
    }
  }
  return Array.from(set);
}

export function getBoroughState(borough: Borough, value: string[]): CheckState {
  if (value.includes(BERLIN_CITY.id) || value.includes(borough.id)) return "checked";
  const cnt = borough.ortsteile.filter((o) => value.includes(o.id)).length;
  if (cnt === 0) return "unchecked";
  if (cnt === borough.ortsteile.length) return "checked";
  return "indeterminate";
}

export function getEffectiveCount(borough: Borough, value: string[]): number {
  if (value.includes(BERLIN_CITY.id) || value.includes(borough.id))
    return borough.ortsteile.length;
  return borough.ortsteile.filter((o) => value.includes(o.id)).length;
}

export function labelFor(id: string): string {
  if (id === BERLIN_CITY.id) return "Berlin (whole city)";
  const b = BERLIN_BOROUGHS.find((x) => x.id === id);
  if (b) return b.name;
  for (const b2 of BERLIN_BOROUGHS) {
    const o = b2.ortsteile.find((x) => x.id === id);
    if (o) return o.name;
  }
  return id;
}

export function highlight(name: string, query: string): React.ReactNode {
  if (!query) return name;
  const lower = name.toLocaleLowerCase("de-DE");
  const idx = lower.indexOf(query.toLocaleLowerCase("de-DE"));
  if (idx === -1) return name;
  return (
    <>
      {name.slice(0, idx)}
      <mark className="bg-yellow-500/20 text-inherit rounded-[2px]">
        {name.slice(idx, idx + query.length)}
      </mark>
      {name.slice(idx + query.length)}
    </>
  );
}

// ---------------------------------------------------------------------------
// TreeCheckbox — indeterminate-aware Radix checkbox
// ---------------------------------------------------------------------------

interface TreeCheckboxProps {
  checked: CheckState;
  onCheckedChange: (checked: boolean | "indeterminate") => void;
  id?: string;
  className?: string;
}

export function TreeCheckbox({ checked, onCheckedChange, id, className }: TreeCheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked === "indeterminate" ? "indeterminate" : checked === "checked"}
      onCheckedChange={onCheckedChange}
      className={cn(
        "relative h-4 w-4 shrink-0 rounded-sm border border-primary ring-offset-background transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground",
        "data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground",
        className
      )}
    >
      <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
        {checked === "indeterminate" ? <Minus className="h-3 w-3" /> : <Check className="h-3 w-3" />}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

// ---------------------------------------------------------------------------
// PillsRow
// ---------------------------------------------------------------------------

interface PillsRowProps {
  value: string[];
  onChange: (next: string[]) => void;
}

export function PillsRow({ value, onChange }: PillsRowProps) {
  if (value.length === 0) return null;
  const remove = (id: string) => onChange(normalize(value).filter((x) => x !== id));
  return (
    <div className="flex flex-wrap gap-1.5 px-3 py-2 border-b border-border">
      {value.map((id) => (
        <span
          key={id}
          className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 text-xs font-medium"
        >
          {labelFor(id)}
          <button
            type="button"
            onClick={() => remove(id)}
            className="ml-0.5 rounded-full hover:bg-primary/20 transition-colors p-0.5"
            aria-label={`Remove ${labelFor(id)}`}
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </span>
      ))}
      {value.length >= 2 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// BoroughRow
// ---------------------------------------------------------------------------

interface BoroughRowProps {
  borough: Borough;
  value: string[];
  onChange: (next: string[]) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  searchQuery: string;
  citySelected: boolean;
}

export function BoroughRow({
  borough,
  value,
  onChange,
  isOpen,
  onToggleOpen,
  searchQuery,
  citySelected,
}: BoroughRowProps) {
  const state = getBoroughState(borough, value);
  const effectiveCount = getEffectiveCount(borough, value);
  const total = borough.ortsteile.length;
  const [hovered, setHovered] = useState(false);

  const handleBoroughToggle = useCallback(() => {
    let next = normalize(value).filter((id) => id !== BERLIN_CITY.id);
    if (state === "checked") {
      next = next.filter((id) => id !== borough.id && !borough.ortsteile.some((o) => o.id === id));
    } else {
      next = next.filter((id) => !borough.ortsteile.some((o) => o.id === id));
      next.push(borough.id);
    }
    onChange(next);
  }, [borough, value, state, onChange]);

  const handleOrtsteilToggle = useCallback(
    (ortsteilId: string, currentlyChecked: boolean) => {
      let next = normalize(value).filter((id) => id !== BERLIN_CITY.id);
      if (currentlyChecked) {
        if (next.includes(borough.id)) {
          next = next.filter((id) => id !== borough.id);
          next = [...next, ...borough.ortsteile.filter((o) => o.id !== ortsteilId).map((o) => o.id)];
        } else {
          next = next.filter((id) => id !== ortsteilId);
        }
      } else {
        if (next.includes(borough.id)) {
          next = next.filter((id) => id !== borough.id);
          next = [...next, ...borough.ortsteile.filter((o) => o.id !== ortsteilId).map((o) => o.id)];
        }
        if (!next.includes(ortsteilId)) next.push(ortsteilId);
        if (borough.ortsteile.every((o) => next.includes(o.id))) {
          next = next.filter((id) => !borough.ortsteile.some((o) => o.id === id));
          next.push(borough.id);
        }
      }
      onChange(next);
    },
    [borough, value, onChange]
  );

  const handleSelectAll = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const next = normalize(value)
        .filter((id) => id !== BERLIN_CITY.id && id !== borough.id && !borough.ortsteile.some((o) => o.id === id));
      onChange([...next, borough.id]);
    },
    [borough, value, onChange]
  );

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange(
        normalize(value).filter(
          (id) => id !== BERLIN_CITY.id && id !== borough.id && !borough.ortsteile.some((o) => o.id === id)
        )
      );
    },
    [borough, value, onChange]
  );

  const visibleOrtsteile = searchQuery
    ? borough.ortsteile.filter((o) =>
        o.name.toLocaleLowerCase("de-DE").includes(searchQuery.toLocaleLowerCase("de-DE"))
      )
    : borough.ortsteile;

  const countLabel =
    state === "indeterminate"
      ? `${effectiveCount}/${total}`
      : state === "checked"
      ? `${total}`
      : `0/${total}`;

  return (
    <div className={cn("select-none", citySelected && "opacity-60")}>
      <div
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-accent/50 transition-colors cursor-pointer"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        role="row"
      >
        <button
          type="button"
          onClick={onToggleOpen}
          className="flex items-center justify-center h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          tabIndex={-1}
          aria-label={isOpen ? "Collapse" : "Expand"}
        >
          {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
        <TreeCheckbox checked={state} onCheckedChange={handleBoroughToggle} />
        <span className="flex-1 text-sm font-medium leading-none cursor-pointer" onClick={handleBoroughToggle}>
          {highlight(borough.name, searchQuery)}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums mr-1">{countLabel}</span>
        {hovered && isOpen && (
          <div className="flex items-center gap-0.5 animate-in fade-in duration-100">
            <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleSelectAll}>All</Button>
            <Button variant="ghost" size="sm" className="h-5 px-1.5 text-[10px] text-muted-foreground hover:text-foreground" onClick={handleClear}>Clear</Button>
          </div>
        )}
      </div>

      <div
        className={cn("overflow-hidden transition-all duration-200 ease-in-out", isOpen ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0")}
        aria-hidden={!isOpen}
      >
        <div className="ml-8 mt-0.5 space-y-0.5 pb-1">
          {visibleOrtsteile.map((ortsteil) => {
            const isChecked = citySelected || value.includes(borough.id) || value.includes(ortsteil.id);
            return (
              <label
                key={ortsteil.id}
                className="flex items-center gap-2 rounded px-2 py-1 hover:bg-accent/40 transition-colors cursor-pointer text-sm text-muted-foreground hover:text-foreground"
              >
                <TreeCheckbox
                  checked={isChecked ? "checked" : "unchecked"}
                  onCheckedChange={() => handleOrtsteilToggle(ortsteil.id, isChecked)}
                />
                <span className="flex-1 leading-none">{highlight(ortsteil.name, searchQuery)}</span>
              </label>
            );
          })}
          {visibleOrtsteile.length === 0 && searchQuery && (
            <p className="px-2 py-1 text-xs text-muted-foreground italic">No matches</p>
          )}
        </div>
      </div>
    </div>
  );
}
