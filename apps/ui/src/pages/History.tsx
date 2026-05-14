import { useSearchParams } from "react-router-dom";
import { useHistory, useProfiles } from "@/api/queries";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { HistoryTable } from "@/components/history/HistoryTable";
import type { NotificationRow } from "@/components/history/HistoryTable";

// --- constants ---
type DatePreset = "24h" | "7d" | "30d" | "all";
type KindFilter = "all" | "new" | "updated";

const DATE_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

const DATE_LABELS: Record<DatePreset, string> = {
  "24h": "last 24 hours",
  "7d": "last 7 days",
  "30d": "last 30 days",
  all: "all time",
};

const DEFAULT_DATE: DatePreset = "7d";

function cutoffDate(preset: DatePreset): Date | null {
  const now = new Date();
  if (preset === "24h") return new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (preset === "7d") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (preset === "30d") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return null; // "all"
}

// --- page ---
export function History() {
  const [params, setParams] = useSearchParams();

  const profileParam = params.get("profile") ?? "all";
  const kindParam = (params.get("kind") ?? "all") as KindFilter;
  const dateParam = (params.get("date") ?? DEFAULT_DATE) as DatePreset;

  const isNonDefault =
    profileParam !== "all" || kindParam !== "all" || dateParam !== DEFAULT_DATE;

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  }

  function clearFilters() {
    setParams({}, { replace: true });
  }

  // Fetch: pass profileId only when a specific profile is selected
  const profileId = profileParam !== "all" ? Number(profileParam) : undefined;
  const history = useHistory(profileId, 500);
  const profiles = useProfiles();

  const profileList = profiles.data ?? [];

  // Client-side filtering
  const cutoff = cutoffDate(dateParam);
  const filtered: NotificationRow[] = (history.data ?? []).filter((row: NotificationRow) => {
    if (kindParam !== "all" && row.kind !== kindParam) return false;
    if (cutoff && new Date(row.sentAt) < cutoff) return false;
    return true;
  });

  // Sort desc
  filtered.sort((a, b) => (a.sentAt < b.sentAt ? 1 : -1));

  const totalBeforeKindDate = (history.data ?? []).filter((row: NotificationRow) => {
    if (cutoff && new Date(row.sentAt) < cutoff) return false;
    return true;
  }).length;

  return (
    <div className="flex flex-col h-full">
      {/* Sticky filter bar */}
      <div className="sticky top-0 z-20 bg-card border-b border-border px-4 py-3 flex items-center gap-3 flex-wrap">
        <span className="text-sm font-medium text-muted-foreground shrink-0">Profile:</span>
        <Select value={profileParam} onValueChange={(v) => setParam("profile", v)}>
          <SelectTrigger className="h-8 w-[160px] text-sm">
            <SelectValue placeholder="All profiles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All profiles</SelectItem>
            {profileList.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="text-sm font-medium text-muted-foreground shrink-0">Kind:</span>
        <Select value={kindParam} onValueChange={(v) => setParam("kind", v)}>
          <SelectTrigger className="h-8 w-[120px] text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="updated">Updated</SelectItem>
          </SelectContent>
        </Select>

        <span className="text-sm font-medium text-muted-foreground shrink-0">Date:</span>
        <Select value={dateParam} onValueChange={(v) => setParam("date", v)}>
          <SelectTrigger className="h-8 w-[160px] text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isNonDefault && (
          <Button variant="ghost" size="sm" className="h-8 text-sm" onClick={clearFilters}>
            Clear
          </Button>
        )}
      </div>

      {/* Table area */}
      <HistoryTable
        rows={filtered}
        profiles={profileList}
        isLoading={history.isLoading || profiles.isLoading}
        totalCount={totalBeforeKindDate}
        rangeLabel={DATE_LABELS[dateParam]}
      />
    </div>
  );
}
