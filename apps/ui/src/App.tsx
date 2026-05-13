import { Button } from "@/components/ui/button";
import { useStatus, useOpenBrowserForReauth } from "./api/queries";

export default function App() {
  const status = useStatus();
  const reauth = useOpenBrowserForReauth();
  return (
    <div className="min-h-screen bg-background text-foreground p-8">
      <h1 className="text-3xl font-bold mb-4">IS24 Watcher</h1>
      <p className="text-muted-foreground mb-4">
        {status.isLoading ? "loading..." : status.error ? `error: ${(status.error as Error).message}` : `session: ${status.data?.session.status} · ${status.data?.profiles.length ?? 0} profile(s)`}
      </p>
      <Button onClick={() => reauth.mutate()}>Reauth via embedded browser</Button>
    </div>
  );
}
