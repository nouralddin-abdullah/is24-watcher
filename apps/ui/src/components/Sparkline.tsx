import { useMemo } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface HistoryRow {
  kind: string;
  sentAt?: string;
}

interface SparklineProps {
  history: HistoryRow[];
}

const HOUR_MS = 3_600_000;
const HOURS = 24;

function bucketByHour(history: HistoryRow[]): number[] {
  const now = Date.now();
  const windowStart = now - HOURS * HOUR_MS;
  const buckets = new Array<number>(HOURS).fill(0);
  for (const row of history) {
    if (row.kind !== "new" || !row.sentAt) continue;
    const t = new Date(row.sentAt).getTime();
    if (t < windowStart) continue;
    const idx = Math.floor((t - windowStart) / HOUR_MS);
    if (idx >= 0 && idx < HOURS) buckets[idx] = (buckets[idx] ?? 0) + 1;
  }
  return buckets;
}

function hourLabel(offsetFromNow: number): string {
  const d = new Date(Date.now() - (HOURS - 1 - offsetFromNow) * HOUR_MS);
  const h = d.getHours();
  const ampm = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${ampm}`;
}

export function Sparkline({ history }: SparklineProps) {
  const buckets = useMemo(() => bucketByHour(history), [history]);
  const maxVal = Math.max(1, ...buckets);

  const svgH = 24;
  const barW = 4;
  const gap = 1;
  const totalW = HOURS * (barW + gap) - gap;

  return (
    <TooltipProvider delayDuration={200}>
      <svg
        width="100%"
        height={svgH}
        viewBox={`0 0 ${totalW} ${svgH}`}
        preserveAspectRatio="none"
        aria-label="Hourly new listings over the last 24 hours"
        role="img"
      >
        {buckets.map((count, i) => {
          const barH = Math.max(1, Math.round((count / maxVal) * svgH));
          const x = i * (barW + gap);
          const y = svgH - barH;
          const label = `${hourLabel(i)}: ${count} new`;
          return (
            <Tooltip key={i}>
              <TooltipTrigger asChild>
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  className="fill-primary opacity-70 hover:opacity-100 cursor-default"
                  rx={1}
                  aria-label={label}
                />
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                {label}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </svg>
    </TooltipProvider>
  );
}
