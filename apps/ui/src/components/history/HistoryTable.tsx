import { ExternalLink, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatHistoryTime } from "@/lib/formatters";
import type { Profile } from "@is24/shared-types";
import { openExternal } from "@/lib/openExternal";

export interface NotificationRow {
  id: number;
  profileId: number;
  exposeId: string;
  kind: "new" | "updated";
  webhookStatus: number | null;
  errorMessage: string | null;
  sentAt: string;
}

interface HistoryTableProps {
  rows: NotificationRow[];
  profiles: Profile[];
  isLoading: boolean;
  totalCount: number;
  rangeLabel: string;
}

function profileName(profiles: Profile[], id: number): string {
  const p = profiles.find((x) => x.id === id);
  return p ? p.name : `(deleted #${id})`;
}

function StatusCell({ status, error }: { status: number | null; error: string | null }) {
  if (error) {
    return (
      <span className="flex items-center gap-1 text-red-500 text-xs">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate max-w-[120px]" title={error}>{error}</span>
      </span>
    );
  }
  if (status == null) return <span className="text-muted-foreground">—</span>;
  const ok = status >= 200 && status < 300;
  return ok ? (
    <span className="flex items-center gap-1 text-green-600 text-xs">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      {status}
    </span>
  ) : (
    <span className="flex items-center gap-1 text-red-500 text-xs">
      <XCircle className="h-3.5 w-3.5 shrink-0" />
      {status}
    </span>
  );
}

export function HistoryTable({ rows, profiles, isLoading, totalCount, rangeLabel }: HistoryTableProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 bg-card z-10 border-b border-border">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">Time</th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Profile</th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Kind</th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">Expose ID</th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Status</th>
              <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Open</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            )}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                  No notifications match these filters.
                </td>
              </tr>
            )}
            {!isLoading && rows.map((row) => (
              <tr key={row.id} className="border-b border-border/50 hover:bg-muted/40 transition-colors">
                <td className="px-3 py-2 font-mono text-xs whitespace-nowrap text-muted-foreground">
                  {formatHistoryTime(row.sentAt)}
                </td>
                <td className="px-3 py-2 max-w-[160px] truncate" title={profileName(profiles, row.profileId)}>
                  {profileName(profiles, row.profileId)}
                </td>
                <td className="px-3 py-2">
                  {row.kind === "new" ? (
                    <Badge className="bg-green-600/15 text-green-700 border-green-600/30 hover:bg-green-600/20">New</Badge>
                  ) : (
                    <Badge className="bg-orange-500/15 text-orange-700 border-orange-500/30 hover:bg-orange-500/20">Updated</Badge>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-xs">{row.exposeId}</td>
                <td className="px-3 py-2">
                  <StatusCell status={row.webhookStatus} error={row.errorMessage} />
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    aria-label="Open on IS24"
                    onClick={() => openExternal(`https://www.immobilienscout24.de/expose/${row.exposeId}`)}
                    className="inline-flex items-center justify-center rounded p-1 text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="sr-only">Open on IS24</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-border px-4 py-2 text-xs text-muted-foreground flex items-center">
        Showing <strong className="mx-1">{rows.length}</strong> of{" "}
        <strong className="mx-1">{totalCount}</strong> in {rangeLabel}
      </div>
    </div>
  );
}
