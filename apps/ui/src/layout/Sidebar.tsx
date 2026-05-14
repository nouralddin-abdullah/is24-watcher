import { Link, useLocation } from "react-router-dom";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useProfiles, useStatus } from "@/api/queries";
import { StatusPill, RunStatusPill } from "@/components/StatusPill";
import { LayoutDashboard, History, Plus } from "lucide-react";

export function Sidebar() {
  const profiles = useProfiles();
  const status = useStatus();
  const loc = useLocation();

  return (
    <aside className="w-[280px] shrink-0 border-r border-border flex flex-col bg-card">
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h1 className="text-base font-semibold">IS24 Watcher</h1>
          {status.data && <StatusPill status={status.data.session.status} />}
        </div>
      </div>

      <div className="px-3 py-2 text-xs uppercase tracking-wider text-muted-foreground">
        Profiles
      </div>
      <ScrollArea className="flex-1 px-2">
        {profiles.isLoading && (
          <div className="text-sm text-muted-foreground px-2 py-1">
            Loading…
          </div>
        )}
        {profiles.error && (
          <div className="text-sm text-red-400 px-2 py-1">
            {(profiles.error as Error).message}
          </div>
        )}
        {profiles.data?.length === 0 && (
          <div className="text-sm text-muted-foreground px-2 py-3">
            No profiles yet. Create one to start watching.
          </div>
        )}
        <div className="flex flex-col gap-1">
          {profiles.data?.map((p) => {
            const active = loc.pathname === `/profiles/${p.id}`;
            return (
              <Link
                key={p.id}
                to={`/profiles/${p.id}`}
                className={`block rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-accent/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{p.name}</span>
                  <RunStatusPill status={p.lastRunStatus} />
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  every {p.intervalMinutes}min
                </div>
              </Link>
            );
          })}
        </div>
      </ScrollArea>

      <div className="p-3 border-t border-border space-y-2">
        <Button asChild variant="default" className="w-full" size="sm">
          <Link to="/profiles/new">
            <Plus className="h-4 w-4 mr-1" />
            New profile
          </Link>
        </Button>
        <Separator />
        <div className="flex flex-col gap-1">
          <NavItem
            to="/"
            icon={<LayoutDashboard className="h-4 w-4" />}
            label="Dashboard"
          />
          <NavItem
            to="/history"
            icon={<History className="h-4 w-4" />}
            label="History"
          />
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  to,
  icon,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
}) {
  const loc = useLocation();
  const active = loc.pathname === to;
  return (
    <Link
      to={to}
      className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ${
        active
          ? "bg-accent text-accent-foreground"
          : "text-muted-foreground hover:bg-accent/40 hover:text-foreground"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}
