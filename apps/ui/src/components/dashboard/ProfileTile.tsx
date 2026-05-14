import { useMemo, useEffect, useState } from "react";
import { ExternalLink, Play, Loader2 } from "lucide-react";
import { toast } from "sonner";

import type { Profile } from "@is24/shared-types";
import { useHistory, useRunNow } from "@/api/queries";
import { summarizeFilters } from "@/lib/filterSummary";
import { relativeTime, startOfToday } from "@/lib/formatters";
import { RunStatusPill } from "@/components/StatusPill";
import { Sparkline } from "@/components/Sparkline";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { openExternal } from "@/lib/openExternal";

interface ProfileTileProps {
  profile: Profile;
}

function ago(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const s = Math.floor(diffMs / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  return `${h}h ago`;
}

export function ProfileTile({ profile: p }: ProfileTileProps) {
  const { line1, line2 } = summarizeFilters(p.filters);
  const historyQ = useHistory(p.id, 500);
  const rows = historyQ.data ?? [];

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const todayCount = useMemo(() => {
    const t0 = startOfToday().getTime();
    return rows.filter(
      (r: { kind: string; sentAt?: string }) =>
        r.kind === "new" && r.sentAt && new Date(r.sentAt).getTime() >= t0
    ).length;
  }, [rows]);

  const lastNew = useMemo(() => {
    const newRows = rows.filter((r: { kind: string; sentAt?: string }) => r.kind === "new" && r.sentAt);
    if (!newRows.length) return null;
    return newRows.reduce((a: { sentAt?: string }, b: { sentAt?: string }) =>
      new Date(a.sentAt!).getTime() > new Date(b.sentAt!).getTime() ? a : b
    );
  }, [rows]);

  const recentNew = useMemo(() => {
    return rows
      .filter((r: { kind: string; sentAt?: string }) => r.kind === "new" && r.sentAt)
      .sort((a: { sentAt?: string }, b: { sentAt?: string }) =>
        new Date(b.sentAt!).getTime() - new Date(a.sentAt!).getTime()
      )
      .slice(0, 3) as Array<{ id: number | string; exposeId: string; sentAt: string }>;
  }, [rows]);

  const runNow = useRunNow();

  const hasRun = p.lastRunAt != null;
  const nextMs = hasRun
    ? new Date(p.lastRunAt!).getTime() + p.intervalMinutes * 60_000 - now
    : null;

  async function handleRunNow() {
    try {
      const result = await runNow.mutateAsync(p.id);
      const n = result.counts.new;
      toast.success(`Run finished — ${n} new listing${n !== 1 ? "s" : ""}`);
    } catch (e) {
      toast.error(`Run failed: ${(e as Error).message}`);
    }
  }

  function openExpose(exposeId: string) {
    openExternal(`https://www.immobilienscout24.de/expose/${exposeId}`);
  }

  return (
    <Card className={cn("flex flex-col", !p.enabled && "opacity-60")}>
      <CardContent className="p-4 flex flex-col gap-3 flex-1">
        {/* Header: name + status */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold truncate text-sm">{p.name}</span>
          {!p.enabled ? (
            <span className="text-xs text-muted-foreground italic shrink-0">Disabled</span>
          ) : (
            <RunStatusPill status={p.lastRunStatus} />
          )}
        </div>

        {/* Filter summary */}
        <div className="text-xs text-muted-foreground leading-snug">
          <div className="truncate">{line1}</div>
          {line2 !== "Any" && <div className="truncate opacity-80">{line2}</div>}
        </div>

        {/* Stats or never-run notice */}
        {!hasRun ? (
          <p className="text-xs text-muted-foreground italic">
            Never run yet — click Run now to test
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1 text-center">
            <div>
              <div className="text-lg font-bold tabular-nums leading-none">{todayCount}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">today</div>
            </div>
            <div>
              <div className="text-sm font-medium tabular-nums leading-none">
                {lastNew ? ago(lastNew.sentAt) : "—"}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">last new</div>
            </div>
            <div>
              <div className="text-sm font-medium tabular-nums leading-none">
                {nextMs != null ? relativeTime(nextMs) : "—"}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">next poll</div>
            </div>
          </div>
        )}

        {/* Sparkline */}
        {hasRun && (
          <div className="w-full">
            <Sparkline history={rows} />
          </div>
        )}

        {/* Recent matches */}
        {hasRun && recentNew.length > 0 && (
          <div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">
              Recent
            </div>
            <ul className="space-y-1">
              {recentNew.map((row) => (
                <li key={row.id} className="flex items-center gap-2 text-xs">
                  <span className="tabular-nums text-muted-foreground flex-1 truncate">
                    {row.exposeId}
                  </span>
                  <span className="text-muted-foreground/70 shrink-0">{ago(row.sentAt)}</span>
                  <button
                    type="button"
                    aria-label={`Open expose ${row.exposeId} on ImmobilienScout24`}
                    onClick={() => openExpose(row.exposeId)}
                    className="shrink-0 rounded p-0.5 hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="sr-only">Open listing</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Run now CTA */}
        <div className="mt-auto pt-1">
          <Button
            className="w-full"
            size="sm"
            onClick={handleRunNow}
            disabled={runNow.isPending}
          >
            {runNow.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run now
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
