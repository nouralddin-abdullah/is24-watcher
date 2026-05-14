import { Loader2, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { useProfiles, useStatus, useOpenBrowserForReauth } from "@/api/queries";
import { ProfileTile } from "@/components/dashboard/ProfileTile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/cn";

function StatusBanner() {
  const statusQ = useStatus();
  const reauth = useOpenBrowserForReauth();
  const sessionStatus = statusQ.data?.session.status;

  if (!sessionStatus || sessionStatus === "ok") return null;

  const isExpired = sessionStatus === "expired";

  async function handleReauth() {
    try {
      await reauth.mutateAsync();
      toast.success("Session restored");
    } catch (e) {
      toast.error(`Reauth failed: ${(e as Error).message}`);
    }
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-3 rounded-lg border px-4 py-3 text-sm mb-6",
        isExpired
          ? "border-red-500/40 bg-red-500/10 text-red-300"
          : "border-amber-500/40 bg-amber-500/10 text-amber-300"
      )}
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
      <span className="flex-1">
        {isExpired
          ? "Reauth needed — IS24 returned a captcha. Click Reauth to open the embedded browser."
          : "Reauth in progress in browser tab…"}
      </span>
      {isExpired && (
        <Button
          size="sm"
          variant="outline"
          className="border-red-500/50 text-red-300 hover:bg-red-500/20 hover:text-red-200 shrink-0"
          onClick={handleReauth}
          disabled={reauth.isPending}
        >
          {reauth.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Reauth now
        </Button>
      )}
    </div>
  );
}

export function Dashboard() {
  const profilesQ = useProfiles();

  if (profilesQ.isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading profiles…
      </div>
    );
  }

  const profiles = profilesQ.data ?? [];

  return (
    <div className="p-6">
      <StatusBanner />

      {profiles.length === 0 ? (
        <div className="flex items-center justify-center h-64">
          <Card className="w-full max-w-sm">
            <CardContent className="p-6 text-center">
              <p className="text-muted-foreground mb-4">
                No profiles yet — create one to start watching listings.
              </p>
              <Button asChild>
                <Link to="/profiles/new">Create one</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {profiles.map((profile) => (
            <ProfileTile key={profile.id} profile={profile} />
          ))}
        </div>
      )}
    </div>
  );
}
