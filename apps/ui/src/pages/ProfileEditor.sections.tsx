/**
 * ProfileEditor.sections.tsx
 * Form sections 2-7 for the ProfileEditor page.
 * Split out to keep ProfileEditor.tsx under 250 LOC.
 */
import type { Dispatch, SetStateAction } from "react";
import {
  Euro, Building, Sparkles, Flame, MoreHorizontal, Bell,
} from "lucide-react";
import type { ProfileFilters, ApartmentType, Equipment, EnergyEfficiencyClass, ExclusionCriterion, PetsAllowed } from "@is24/shared-types";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { EditorSection } from "@/components/editor/EditorSection";
import { RangeInput } from "@/components/editor/RangeInput";
import { ChipMulti } from "@/components/editor/ChipMulti";
import { WebhookField } from "@/components/editor/WebhookField";

// ---------------------------------------------------------------------------
// Option tables
// ---------------------------------------------------------------------------

const APARTMENT_TYPES: { value: ApartmentType; label: string }[] = [
  { value: "apartment", label: "Apartment" },
  { value: "loft", label: "Loft" },
  { value: "maisonette", label: "Maisonette" },
  { value: "penthouse", label: "Penthouse" },
  { value: "terraced_flat", label: "Terraced flat" },
  { value: "ground_floor", label: "Ground floor" },
  { value: "raised_ground_floor", label: "Raised ground floor" },
  { value: "half_basement", label: "Half basement" },
  { value: "roof_storey", label: "Roof storey" },
  { value: "other", label: "Other" },
];

const EQUIPMENT_OPTIONS: { value: Equipment; label: string }[] = [
  { value: "balcony", label: "Balcony" },
  { value: "garden", label: "Garden" },
  { value: "parking", label: "Parking" },
  { value: "builtinkitchen", label: "Built-in kitchen" },
  { value: "passengerelevator", label: "Elevator" },
  { value: "cellar", label: "Cellar" },
  { value: "guesttoilet", label: "Guest toilet" },
  { value: "handicappedaccessible", label: "Barrier-free" },
];

const ENERGY_CLASSES: { value: EnergyEfficiencyClass; label: string }[] = [
  { value: "a_plus", label: "A+" },
  { value: "a", label: "A" },
  { value: "b", label: "B" },
  { value: "c", label: "C" },
  { value: "d", label: "D" },
  { value: "e", label: "E" },
  { value: "f", label: "F" },
  { value: "g", label: "G" },
  { value: "h", label: "H" },
];

const HEATING_TYPES = [
  { value: "central_heating", label: "Central" },
  { value: "self_contained_central_heating", label: "Self-contained" },
  { value: "floor_heating", label: "Floor" },
  { value: "district_heating", label: "District" },
  { value: "gas_heating", label: "Gas" },
  { value: "oil_heating", label: "Oil" },
  { value: "solar_heating", label: "Solar" },
  { value: "wood_pellet_heating", label: "Wood pellet" },
  { value: "electric_heating", label: "Electric" },
];

const PETS_OPTIONS: { value: PetsAllowed; label: string }[] = [
  { value: "yes", label: "Allowed" },
  { value: "negotiable", label: "Negotiable" },
  { value: "no", label: "Not allowed" },
];

// Tauschwohnung (swap flat) gets its own dedicated, more discoverable switch
// in the Misc section. We keep "project_listing" here as a generic chip for
// the less-common case.
const EXCLUSION_OPTIONS: { value: ExclusionCriterion; label: string }[] = [
  { value: "project_listing", label: "Hide new-build projects" },
];

const FIRST_ACTIVATION_OPTIONS = [
  { value: "any" as const, label: "Any" },
  { value: 1 as const, label: "1 day" },
  { value: 3 as const, label: "3 days" },
  { value: 7 as const, label: "7 days" },
  { value: 14 as const, label: "14 days" },
  { value: 30 as const, label: "30 days" },
];

const INTERNET_SPEED_OPTIONS = [
  { value: "any" as const, label: "Any" },
  { value: 100000 as const, label: "100 Mbit/s" },
  { value: 250000 as const, label: "250 Mbit/s" },
  { value: 1000000 as const, label: "1 Gbit/s" },
];

const SORT_OPTIONS = [
  { value: "1", label: "Relevance" },
  { value: "2", label: "Date (newest first)" },
  { value: "3", label: "Price (ascending)" },
  { value: "4", label: "Price (descending)" },
  { value: "5", label: "Size (ascending)" },
  { value: "6", label: "Size (descending)" },
  { value: "7", label: "Rooms (ascending)" },
  { value: "8", label: "Rooms (descending)" },
];

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

import type { FormState } from "./ProfileEditor.utils";

interface SectionsProps {
  form: FormState;
  setForm: Dispatch<SetStateAction<FormState>>;
  patchFilters: (patch: Partial<ProfileFilters>) => void;
  errors: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function SwitchRow({ id, label, checked, onCheckedChange }: {
  id: string; label: string; checked: boolean; onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Label htmlFor={id} className="text-sm cursor-pointer select-none">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

function humanizeMinutes(m: number): string {
  if (m < 60) return `every ${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `every ${h}h` : `every ${h}h ${rem}min`;
}

const CURRENT_YEAR = new Date().getFullYear();

// ---------------------------------------------------------------------------
// FilterSections — sections 2-7
// ---------------------------------------------------------------------------

export function FilterSections({ form, setForm, patchFilters, errors }: SectionsProps) {
  const f = form.filters;

  return (
    <>
      {/* Section 2: Price & size */}
      <EditorSection title="Price & size" icon={<Euro className="h-4 w-4" />} defaultOpen>
        <div className="space-y-1.5">
          <Label htmlFor="price-type">Price type</Label>
          <Select
            value={f.pricetype}
            onValueChange={(v) => patchFilters({ pricetype: v as ProfileFilters["pricetype"] })}
          >
            <SelectTrigger id="price-type" className="h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rentpermonth">Kaltmiete · base rent only</SelectItem>
              <SelectItem value="calculatedtotalrent">Warmmiete · includes utilities</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Price range</Label>
          <RangeInput
            id="price"
            value={f.price}
            onChange={(v) => patchFilters({ price: v })}
            unit="€/month"
            min={0}
            error={errors.price}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Living space</Label>
          <RangeInput
            id="livingspace"
            value={f.livingspace ?? {}}
            onChange={(v) => patchFilters({ livingspace: v })}
            unit="m²"
            min={0}
            error={errors.livingspace}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Rooms</Label>
          <RangeInput
            id="rooms"
            value={f.rooms ?? {}}
            onChange={(v) => patchFilters({ rooms: v })}
            step={0.5}
            unit="rooms"
            min={0}
            max={20}
            error={errors.rooms}
          />
        </div>
      </EditorSection>

      {/* Section 3: Apartment */}
      <EditorSection title="Apartment" icon={<Building className="h-4 w-4" />}>
        <div className="space-y-1.5">
          <Label id="apt-type-label">Apartment type</Label>
          <ChipMulti
            aria-label="Apartment type"
            options={APARTMENT_TYPES}
            value={f.apartmenttype ?? []}
            onChange={(v) => patchFilters({ apartmenttype: (v as ApartmentType[]) ?? [] })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Floor</Label>
          <RangeInput
            id="floor"
            value={f.floor ?? {}}
            onChange={(v) => patchFilters({ floor: v })}
            min={0}
            max={50}
            error={errors.floor}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Construction year</Label>
          <RangeInput
            id="constructionyear"
            value={f.constructionyear ?? {}}
            onChange={(v) => patchFilters({ constructionyear: v })}
            min={1800}
            max={CURRENT_YEAR}
            placeholder={{ min: "1800", max: String(CURRENT_YEAR) }}
            error={errors.constructionyear}
          />
        </div>
      </EditorSection>

      {/* Section 4: Equipment */}
      <EditorSection title="Equipment" icon={<Sparkles className="h-4 w-4" />}>
        <ChipMulti
          aria-label="Equipment"
          options={EQUIPMENT_OPTIONS}
          value={f.equipment ?? []}
          onChange={(v) => patchFilters({ equipment: (v as Equipment[]) ?? [] })}
        />
      </EditorSection>

      {/* Section 5: Energy & heating */}
      <EditorSection title="Energy & heating" icon={<Flame className="h-4 w-4" />}>
        <div className="space-y-1.5">
          <Label>Energy class</Label>
          <ChipMulti
            aria-label="Energy class"
            options={ENERGY_CLASSES}
            value={f.energyefficiencyclass ?? []}
            onChange={(v) => patchFilters({ energyefficiencyclass: (v as EnergyEfficiencyClass[]) ?? [] })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Heating type</Label>
          <ChipMulti
            aria-label="Heating type"
            options={HEATING_TYPES}
            value={f.heatingtype ?? []}
            onChange={(v) => patchFilters({ heatingtype: (v as string[]) ?? [] })}
          />
        </div>
      </EditorSection>

      {/* Section 6: Misc */}
      <EditorSection title="Misc" icon={<MoreHorizontal className="h-4 w-4" />}>
        <div className="space-y-1.5">
          <Label>Pets</Label>
          <ChipMulti
            aria-label="Pets allowed"
            options={PETS_OPTIONS}
            value={f.petsallowed ?? []}
            onChange={(v) => patchFilters({ petsallowed: (v as PetsAllowed[]) ?? [] })}
          />
        </div>
        <SwitchRow
          id="hide-tauschwohnungen"
          label="Hide Tauschwohnungen (apartment swap listings)"
          checked={(f.exclusioncriteria ?? []).includes("swap_flat")}
          onCheckedChange={(v) => {
            const current = new Set(f.exclusioncriteria ?? []);
            if (v) current.add("swap_flat"); else current.delete("swap_flat");
            patchFilters({ exclusioncriteria: [...current] as ExclusionCriterion[] });
          }}
        />
        <SwitchRow
          id="wbs"
          label="Only show WBS-required listings"
          checked={f.wbs ?? false}
          onCheckedChange={(v) => patchFilters(v ? { wbs: true, hideWbs: false } : { wbs: false })}
        />
        <SwitchRow
          id="hide-wbs"
          label="Hide WBS-required listings"
          checked={f.hideWbs ?? false}
          onCheckedChange={(v) => patchFilters(v ? { hideWbs: true, wbs: false } : { hideWbs: false })}
        />
        <SwitchRow id="haspromotion" label="Premium listings only (paywall)" checked={f.haspromotion ?? false} onCheckedChange={(v) => patchFilters({ haspromotion: v })} />
        <SwitchRow id="newbuilding" label="New build" checked={f.newbuilding ?? false} onCheckedChange={(v) => patchFilters({ newbuilding: v })} />
        <SwitchRow id="noprovision" label="No broker commission" checked={f.noprovision ?? false} onCheckedChange={(v) => patchFilters({ noprovision: v })} />
        <div className="space-y-1.5">
          <Label>First activation within</Label>
          <ChipMulti
            aria-label="First activation within"
            mode="single"
            options={FIRST_ACTIVATION_OPTIONS}
            value={f.firstactivation != null ? f.firstactivation : "any"}
            onChange={(v) => patchFilters({ firstactivation: v === "any" || v == null ? undefined : (v as 1 | 3 | 7 | 14 | 30) })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Minimum internet speed</Label>
          <ChipMulti
            aria-label="Minimum internet speed"
            mode="single"
            options={INTERNET_SPEED_OPTIONS}
            value={f.minimuminternetspeed != null ? f.minimuminternetspeed : "any"}
            onChange={(v) => patchFilters({ minimuminternetspeed: v === "any" || v == null ? undefined : (v as 100000 | 250000 | 1000000) })}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Exclusion criteria</Label>
          <ChipMulti
            aria-label="Exclusion criteria"
            options={EXCLUSION_OPTIONS}
            value={f.exclusioncriteria ?? []}
            onChange={(v) => patchFilters({ exclusioncriteria: (v as ExclusionCriterion[]) ?? [] })}
          />
        </div>
      </EditorSection>

      {/* Section 7: Polling & notifications */}
      <EditorSection title="Polling & notifications" icon={<Bell className="h-4 w-4" />} defaultOpen>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="interval-slider">Poll interval</Label>
            <span className="text-sm font-medium tabular-nums">
              {humanizeMinutes(form.intervalMinutes)}
            </span>
          </div>
          <Slider
            id="interval-slider"
            min={5}
            max={360}
            step={5}
            value={[form.intervalMinutes]}
            onValueChange={(vals) => setForm((s) => ({ ...s, intervalMinutes: vals[0] ?? s.intervalMinutes }))}
            aria-label="Poll interval in minutes"
            aria-valuetext={humanizeMinutes(form.intervalMinutes)}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>5 min</span>
            <span>6 h</span>
          </div>
          {errors.interval && (
            <p role="alert" className="text-xs text-destructive">{errors.interval}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sort-select">Sort order</Label>
          <Select
            value={String(form.sort)}
            onValueChange={(v) => setForm((s) => ({ ...s, sort: Number(v) }))}
          >
            <SelectTrigger id="sort-select" className="h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs italic text-muted-foreground">
            Newest first is recommended for polling — other sorts may miss new listings.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="depth-slider">Scan depth per poll</Label>
            <span className="text-sm font-medium tabular-nums">
              {form.maxPagesPerTick} page{form.maxPagesPerTick !== 1 ? "s" : ""} ({form.maxPagesPerTick * 20} listings)
            </span>
          </div>
          <Slider
            id="depth-slider"
            min={1}
            max={100}
            step={1}
            value={[form.maxPagesPerTick]}
            onValueChange={(vals) => setForm((s) => ({ ...s, maxPagesPerTick: vals[0] ?? s.maxPagesPerTick }))}
            aria-label="Scan depth per poll"
            aria-valuetext={`${form.maxPagesPerTick} page${form.maxPagesPerTick !== 1 ? "s" : ""}`}
          />
          <p className="text-xs italic text-muted-foreground">
            How many pages of 20 listings to walk on each poll. 1 (default) catches anything posted
            since the last check on most filters. Increase if your filter has many new listings/hour
            or your interval is long.
          </p>
          {errors.maxPagesPerTick && (
            <p role="alert" className="text-xs text-destructive">{errors.maxPagesPerTick}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="webhook-url">Webhook URL (Discord)</Label>
          <WebhookField
            value={form.webhookUrl}
            onChange={(v) => setForm((s) => ({ ...s, webhookUrl: v }))}
            error={errors.webhookUrl}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="mention-role">Mention role ID (optional)</Label>
          <Input
            id="mention-role"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 1234567890123456789"
            value={form.mentionRoleId}
            onChange={(e) => setForm((s) => ({ ...s, mentionRoleId: e.target.value.trim() }))}
            aria-describedby={errors.mentionRoleId ? "mention-role-err" : "mention-role-help"}
            className="h-9 text-sm font-mono"
          />
          <p id="mention-role-help" className="text-xs italic text-muted-foreground">
            Discord role ID to <code>@mention</code> in each post. Get it via Discord → Server
            Settings → Roles → right-click role → "Copy ID" (requires Developer Mode).
          </p>
          {errors.mentionRoleId && (
            <p id="mention-role-err" role="alert" className="text-xs text-destructive">{errors.mentionRoleId}</p>
          )}
        </div>

        <SwitchRow
          id="notify-updates"
          label="Also notify when an existing listing's price or modification time changes"
          checked={form.notifyUpdates}
          onCheckedChange={(v) => setForm((s) => ({ ...s, notifyUpdates: v }))}
        />
      </EditorSection>
    </>
  );
}
