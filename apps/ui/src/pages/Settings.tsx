import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Settings as SettingsIcon, Power, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSession, useOpenBrowserForReauth } from "@/api/queries";
import { StatusPill } from "@/components/StatusPill";

export function Settings() {
  const session = useSession();
  const reauth = useOpenBrowserForReauth();
  const [autoStart, setAutoStart] = useState<boolean | null>(null);
  const [version, setVersion] = useState<string>("");

  const inElectron = typeof window !== "undefined" && Boolean(window.api?.isElectron);

  useEffect(() => {
    if (!inElectron) return;
    window.api?.getAutoStart?.().then((v) => setAutoStart(Boolean(v))).catch(() => setAutoStart(null));
    window.api?.getAppVersion?.().then(setVersion).catch(() => setVersion(""));
  }, [inElectron]);

  async function toggleAutoStart(next: boolean) {
    if (!inElectron) return;
    try {
      const applied = await window.api!.setAutoStart!(next);
      setAutoStart(Boolean(applied));
      toast.success(applied ? "Will start with Windows" : "Won't start with Windows");
    } catch (err) {
      toast.error("Couldn't change autostart", { description: (err as Error).message });
    }
  }

  async function handleReauth() {
    try {
      await reauth.mutateAsync();
      toast.success("Session reauthenticated");
    } catch (err) {
      toast.error("Reauth failed", { description: (err as Error).message });
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-2">
        <SettingsIcon className="h-5 w-5 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Settings</h1>
      </div>

      <Card>
        <CardContent className="p-5 space-y-4">
          <h2 className="text-sm font-semibold">Session</h2>
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label>Current session status</Label>
              <p className="text-xs text-muted-foreground">
                If polling fails with a captcha, click Reauth to open the embedded browser.
              </p>
            </div>
            {session.data && <StatusPill status={session.data.status} />}
          </div>
          <Button size="sm" variant="outline" onClick={handleReauth} disabled={reauth.isPending}>
            <Power className="h-4 w-4 mr-1.5" />
            {reauth.isPending ? "Opening browser…" : "Reauthenticate now"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-4">
          <h2 className="text-sm font-semibold">Startup</h2>
          {!inElectron ? (
            <p className="text-xs text-muted-foreground">
              Auto-start with Windows is only available in the desktop app build.
            </p>
          ) : autoStart === null ? (
            <p className="text-xs text-muted-foreground">Loading…</p>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="autostart">Start IS24 Watcher when Windows starts</Label>
                <p className="text-xs text-muted-foreground">
                  Launches hidden to the system tray so polling runs in the background.
                </p>
              </div>
              <Switch id="autostart" checked={autoStart} onCheckedChange={toggleAutoStart} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">App version</span>
            <span className="font-mono text-xs">{version || "—"}</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Source</span>
            <button
              type="button"
              className="text-xs flex items-center gap-1 hover:underline"
              onClick={() => window.api?.openExternal?.("https://www.immobilienscout24.de/")}
            >
              ImmobilienScout24
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
