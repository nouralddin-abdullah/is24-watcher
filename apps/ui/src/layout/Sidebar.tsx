import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useProfiles, useStatus } from "@/api/queries";
import { StatusPill } from "@/components/StatusPill";
import { ProfileCard } from "@/components/ProfileCard";
import { useProfileOrderStore } from "@/stores/profileOrder";
import { LayoutDashboard, History, Plus, Settings as SettingsIcon } from "lucide-react";
import type { Profile } from "@is24/shared-types";

export function Sidebar() {
  const profiles = useProfiles();
  const status = useStatus();
  const loc = useLocation();
  const { order, setOrder, mergeWithApi } = useProfileOrderStore();

  // Keep local order in sync when API data changes
  useEffect(() => {
    if (profiles.data) {
      mergeWithApi(profiles.data.map((p) => p.id));
    }
  }, [profiles.data, mergeWithApi]);

  // Build display list sorted by local order
  const profileMap = new Map<number, Profile>(profiles.data?.map((p) => [p.id, p]) ?? []);
  const sortedProfiles: Profile[] = order
    .map((id) => profileMap.get(id))
    .filter((p): p is Profile => p != null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = order.indexOf(active.id as number);
      const newIndex = order.indexOf(over.id as number);
      setOrder(arrayMove(order, oldIndex, newIndex));
    }
  }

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
      {/* Plain overflow-y-auto instead of Radix ScrollArea: its Viewport
          doesn't constrain horizontal width, which let long filter summaries
          push the status pill and more-menu off the right edge. */}
      <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-2">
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
        <div className="flex flex-col gap-1 py-1 min-w-0">
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={order} strategy={verticalListSortingStrategy}>
              {sortedProfiles.map((p) => (
                <ProfileCard key={p.id} profile={p} />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      </div>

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
          <NavItem
            to="/settings"
            icon={<SettingsIcon className="h-4 w-4" />}
            label="Settings"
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
