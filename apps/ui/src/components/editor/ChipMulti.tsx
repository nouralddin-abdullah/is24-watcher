import { cn } from "@/lib/cn";

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

export interface ChipMultiProps<T extends string | number> {
  options: ChipOption<T>[];
  value: T[] | T | undefined;
  onChange: (next: T[] | T | undefined) => void;
  mode?: "multi" | "single";
  "aria-label"?: string;
}

export function ChipMulti<T extends string | number>({
  options,
  value,
  onChange,
  mode = "multi",
  "aria-label": ariaLabel,
}: ChipMultiProps<T>) {
  function isSelected(v: T): boolean {
    if (value == null) return false;
    if (Array.isArray(value)) return value.includes(v);
    return value === v;
  }

  function toggle(v: T) {
    if (mode === "single") {
      // clicking the already-selected chip deselects → undefined
      if (!Array.isArray(value) && value === v) {
        onChange(undefined);
      } else {
        onChange(v);
      }
    } else {
      const arr = Array.isArray(value) ? value : value != null ? [value as T] : [];
      if (arr.includes(v)) {
        const next = arr.filter((x) => x !== v);
        onChange(next.length === 0 ? [] : next);
      } else {
        onChange([...arr, v]);
      }
    }
  }

  return (
    <div
      role={mode === "single" ? "radiogroup" : "group"}
      aria-label={ariaLabel}
      className="flex flex-wrap gap-2"
    >
      {options.map((opt) => {
        const selected = isSelected(opt.value);
        return (
          <button
            key={String(opt.value)}
            type="button"
            role={mode === "single" ? "radio" : "checkbox"}
            aria-checked={selected}
            onClick={() => toggle(opt.value)}
            className={cn(
              "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
              selected
                ? "border-primary bg-primary text-primary-foreground ring-1 ring-primary ring-offset-1"
                : "border-border bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
