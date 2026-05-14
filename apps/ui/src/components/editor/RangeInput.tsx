import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

export interface RangeInputProps {
  id?: string;
  value: { min?: number; max?: number };
  onChange: (next: { min?: number; max?: number }) => void;
  step?: number;
  unit?: string;
  placeholder?: { min?: string; max?: string };
  min?: number;
  max?: number;
  error?: string;
}

export function RangeInput({
  id,
  value,
  onChange,
  step = 1,
  unit,
  placeholder,
  min,
  max,
  error,
}: RangeInputProps) {
  const minId = id ? `${id}-min` : undefined;
  const maxId = id ? `${id}-max` : undefined;
  const errId = id && error ? `${id}-err` : undefined;

  function parseVal(raw: string): number | undefined {
    if (raw.trim() === "") return undefined;
    const n = parseFloat(raw);
    return isNaN(n) ? undefined : n;
  }

  const hasError =
    error ||
    (value.min != null && value.max != null && value.min > value.max);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 flex-1">
          <Input
            id={minId}
            type="number"
            step={step}
            min={min}
            max={max}
            value={value.min ?? ""}
            placeholder={placeholder?.min ?? "min"}
            aria-describedby={errId}
            aria-label={`Minimum${unit ? ` ${unit}` : ""}`}
            onChange={(e) => onChange({ ...value, min: parseVal(e.target.value) })}
            className={cn("h-9 text-sm", hasError && "border-destructive")}
          />
          {unit && (
            <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
              {unit}
            </span>
          )}
        </div>
        <span className="text-muted-foreground text-sm shrink-0">to</span>
        <div className="flex items-center gap-1.5 flex-1">
          <Input
            id={maxId}
            type="number"
            step={step}
            min={min}
            max={max}
            value={value.max ?? ""}
            placeholder={placeholder?.max ?? "max"}
            aria-describedby={errId}
            aria-label={`Maximum${unit ? ` ${unit}` : ""}`}
            onChange={(e) => onChange({ ...value, max: parseVal(e.target.value) })}
            className={cn("h-9 text-sm", hasError && "border-destructive")}
          />
          {unit && (
            <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
              {unit}
            </span>
          )}
        </div>
      </div>
      {hasError && (
        <p id={errId} role="alert" className="text-xs text-destructive">
          {error ?? "Minimum must not exceed maximum"}
        </p>
      )}
    </div>
  );
}
