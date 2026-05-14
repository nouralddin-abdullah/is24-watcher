import { useState } from "react";
import { LocationTree } from "@/components/LocationTree";

export function LocationTreeDemo() {
  const [value, setValue] = useState<string[]>([]);

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">LocationTree Demo</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manual smoke-test for the Berlin LocationTree component.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
          <LocationTree value={value} onChange={setValue} />

          <div className="space-y-3">
            <div className="rounded-lg border border-border bg-card p-4 min-w-[220px]">
              <h2 className="text-sm font-semibold mb-2">Current value</h2>
              {value.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Empty (no filter)</p>
              ) : (
                <pre className="text-xs font-mono whitespace-pre-wrap break-all text-muted-foreground">
                  {JSON.stringify(value, null, 2)}
                </pre>
              )}
            </div>

            <div className="rounded-lg border border-border bg-card p-4 space-y-2">
              <h2 className="text-sm font-semibold mb-2">Quick-set presets</h2>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  className="text-left text-xs px-3 py-1.5 rounded border border-border hover:bg-accent transition-colors"
                  onClick={() => setValue(["1276003001"])}
                >
                  Whole city
                </button>
                <button
                  type="button"
                  className="text-left text-xs px-3 py-1.5 rounded border border-border hover:bg-accent transition-colors"
                  onClick={() => setValue(["1100000001", "1100000003"])}
                >
                  Mitte + Pankow
                </button>
                <button
                  type="button"
                  className="text-left text-xs px-3 py-1.5 rounded border border-border hover:bg-accent transition-colors"
                  onClick={() =>
                    setValue([
                      "110000000301", // Prenzlauer Berg
                      "110000000307", // Pankow
                      "110000000101", // Mitte
                    ])
                  }
                >
                  3 Ortsteile
                </button>
                <button
                  type="button"
                  className="text-left text-xs px-3 py-1.5 rounded border border-border hover:bg-accent transition-colors"
                  onClick={() => setValue([])}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
