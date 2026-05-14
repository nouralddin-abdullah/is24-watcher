import { Badge } from "@/components/ui/badge";
import type { SessionStatus } from "@is24/shared-types";

type RunStatus = "ok" | "session_expired" | "rate_limited" | "error" | null;

const SESSION_COLOR: Record<SessionStatus, string> = {
  ok: "bg-green-500/15 text-green-300 border-green-500/30",
  expired: "bg-red-500/15 text-red-300 border-red-500/30",
  reauth_in_progress: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};
const SESSION_LABEL: Record<SessionStatus, string> = {
  ok: "Online",
  expired: "Reauth needed",
  reauth_in_progress: "Reauthenticating…",
};

export function StatusPill({ status }: { status: SessionStatus }) {
  return (
    <Badge variant="outline" className={`${SESSION_COLOR[status]} border`}>
      {SESSION_LABEL[status]}
    </Badge>
  );
}

const RUN_COLOR: Record<NonNullable<RunStatus>, string> = {
  ok: "bg-green-500/15 text-green-300 border-green-500/30",
  session_expired: "bg-red-500/15 text-red-300 border-red-500/30",
  rate_limited: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  error: "bg-red-500/15 text-red-300 border-red-500/30",
};
const RUN_LABEL: Record<NonNullable<RunStatus>, string> = {
  ok: "Healthy",
  session_expired: "Reauth needed",
  rate_limited: "Rate-limited",
  error: "Error",
};

export function RunStatusPill({ status }: { status: RunStatus }) {
  if (status === null) {
    return (
      <Badge
        variant="outline"
        className="bg-muted/30 text-muted-foreground border-muted-foreground/20 border"
      >
        Never run
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={`${RUN_COLOR[status]} border`}>
      {RUN_LABEL[status]}
    </Badge>
  );
}
