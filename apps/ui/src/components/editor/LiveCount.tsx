import { useEffect, useRef, useState } from "react";
import type { ProfileFilters } from "@is24/shared-types";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { usePreview } from "@/api/queries";
import { cn } from "@/lib/cn";

export interface LiveCountProps {
  filters: ProfileFilters;
  sort: number;
}

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function LiveCount({ filters, sort }: LiveCountProps) {
  const debouncedFilters = useDebouncedValue(filters, 500);
  const debouncedSort = useDebouncedValue(sort, 500);
  const { mutate: preview, isPending, isError } = usePreview();
  const [count, setCount] = useState<number | null>(null);
  // Track the last request so stale responses are ignored
  const reqId = useRef(0);

  const hasGeocode = debouncedFilters.geocodes.length > 0;

  useEffect(() => {
    if (!hasGeocode) {
      setCount(null);
      return;
    }
    const id = ++reqId.current;
    preview(
      { filters: debouncedFilters, sort: debouncedSort },
      {
        onSuccess: (data) => {
          if (reqId.current === id) setCount(data.totalHits);
        },
        onError: () => {
          if (reqId.current === id) setCount(null);
        },
      }
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedFilters, debouncedSort]);

  const noGeocode = !hasGeocode;
  const isZero = count === 0;

  let tooltipText = "Number of matching listings on IS24 right now";
  if (noGeocode) tooltipText = "Select a location to see match count";
  else if (isError) tooltipText = "Could not load preview — session may be expired";
  else if (isZero) tooltipText = "No listings match — try widening filters";

  let content: React.ReactNode;
  if (noGeocode) {
    content = "—";
  } else if (isPending) {
    content = (
      <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" aria-label="Loading" />
    );
  } else if (isError || count === null) {
    content = "?";
  } else {
    content = count.toLocaleString();
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              "cursor-default select-none tabular-nums min-w-[3rem] justify-center",
              isZero && "text-amber-600 border-amber-400 dark:text-amber-400"
            )}
            aria-live="polite"
            aria-label={`${typeof count === "number" ? count : "unknown"} matching listings`}
          >
            {content}
            {!noGeocode && !isPending && typeof count === "number" && (
              <span className="ml-1 text-muted-foreground font-normal">matches</span>
            )}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs text-center">
          {tooltipText}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
