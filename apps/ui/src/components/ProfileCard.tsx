import React, { useEffect, useState, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical, MoreHorizontal, Play, Power, Copy, Trash2,
} from "lucide-react";
import { toast } from "sonner";

import type { Profile } from "@is24/shared-types";
import { RunStatusPill } from "@/components/StatusPill";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useRunNow, useDeleteProfile, useCreateProfile, useUpdateProfile, useHistory } from "@/api/queries";
import { summarizeFilters } from "@/lib/filterSummary";
import { relativeTime, startOfToday } from "@/lib/formatters";
import { cn } from "@/lib/cn";

interface ProfileCardProps {
  profile: Profile;
}

export function ProfileCard({ profile: p }: ProfileCardProps) {
  const navigate = useNavigate();
  const loc = useLocation();
  const active = loc.pathname === `/profiles/${p.id}`;

  // Drag & drop
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: p.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : undefined,
  };

  // Countdown ticker
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Today's notification count
  const historyQuery = useHistory(p.id, 200);
  const todayCount = React.useMemo(() => {
    if (!historyQuery.data) return 0;
    const t0 = startOfToday().getTime();
    return historyQuery.data.filter((h: { sentAt?: string }) => {
      if (!h.sentAt) return false;
      return new Date(h.sentAt).getTime() >= t0;
    }).length;
  }, [historyQuery.data]);

  // Mutation hooks
  const runNow = useRunNow();
  const deleteProfile = useDeleteProfile();
  const createProfile = useCreateProfile();
  const updateProfile = useUpdateProfile();

  // Delete dialog
  const [deleteOpen, setDeleteOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  // Filter summary
  const { line1, line2 } = summarizeFilters(p.filters);

  // Stats line
  function renderStats() {
    if (!p.enabled) {
      return <span className="text-muted-foreground/60 italic">Disabled</span>;
    }
    if (p.lastRunStatus === "session_expired") {
      return <span className="text-red-400">Session expired — reauth needed</span>;
    }
    const nextMs = p.lastRunAt
      ? new Date(p.lastRunAt).getTime() + p.intervalMinutes * 60_000 - now
      : 0;
    const nextStr = relativeTime(nextMs);
    return (
      <>
        <span>next {nextStr}</span>
        <span className="text-muted-foreground/50">·</span>
        <span>{todayCount} today</span>
      </>
    );
  }

  async function handleRunNow() {
    try {
      const result = await runNow.mutateAsync(p.id);
      const n = result.counts.new;
      toast.success(`Run finished — ${n} new listing${n !== 1 ? "s" : ""}`);
    } catch (e) {
      toast.error(`Run failed: ${(e as Error).message}`);
    }
  }

  async function handleToggleEnabled() {
    try {
      await updateProfile.mutateAsync({ id: p.id, patch: { enabled: !p.enabled } });
      toast.success(p.enabled ? "Profile disabled" : "Profile enabled");
    } catch (e) {
      toast.error(`Failed: ${(e as Error).message}`);
    }
  }

  async function handleDuplicate() {
    try {
      const { id: _id, lastRunAt: _lr, lastRunStatus: _ls, lastRunMessage: _lm, enabled: _en, ...rest } = p as Profile & { id: number; lastRunAt: string | null; lastRunStatus: string | null; lastRunMessage: string | null };
      const created = await createProfile.mutateAsync({
        ...rest,
        name: `${p.name} (copy)`,
        enabled: false,
      });
      toast.success("Profile duplicated");
      navigate(`/profiles/${created.id}`);
    } catch (e) {
      toast.error(`Duplicate failed: ${(e as Error).message}`);
    }
  }

  async function handleDelete() {
    try {
      await deleteProfile.mutateAsync(p.id);
      toast.success("Profile deleted");
      if (active) navigate("/");
    } catch (e) {
      toast.error(`Delete failed: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={cn(
          "group relative flex items-stretch rounded-md text-sm transition-colors cursor-pointer select-none w-full min-w-0 overflow-hidden",
          active
            ? "bg-accent/80 border-l-4 border-primary shadow-sm"
            : "border-l-4 border-transparent hover:bg-accent/40",
        )}
        onClick={(e) => {
          // Don't navigate if clicking drag handle or menu trigger
          const target = e.target as HTMLElement;
          if (target.closest("[data-nodrag]")) return;
          navigate(`/profiles/${p.id}`);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") navigate(`/profiles/${p.id}`);
        }}
      >
        {/* Drag handle */}
        <button
          data-nodrag
          aria-label="Reorder profile"
          className="flex items-center px-1 text-muted-foreground/40 hover:text-muted-foreground cursor-grab active:cursor-grabbing shrink-0"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" />
        </button>

        {/* Card body */}
        <div className="flex-1 min-w-0 py-2 pr-2">
          {/* Row 1: name + run status */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-medium flex-1 min-w-0">{p.name}</span>
            <span className="shrink-0"><RunStatusPill status={p.lastRunStatus} /></span>
          </div>

          {/* Row 2: filter summary */}
          <div className="text-xs text-muted-foreground mt-0.5 truncate min-w-0 overflow-hidden whitespace-nowrap">
            {line1}
            {line2 !== "Any" && (
              <>
                <span className="mx-1 opacity-50">·</span>
                {line2}
              </>
            )}
          </div>

          {/* Row 3: stats + more menu */}
          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground min-w-0">
            <span className="flex items-center gap-1.5 flex-1 min-w-0 truncate whitespace-nowrap overflow-hidden">
              {renderStats()}
            </span>

            {/* More menu — visible on hover */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  ref={menuTriggerRef}
                  data-nodrag
                  aria-label={`More options for ${p.name}`}
                  className="opacity-60 group-hover:opacity-100 focus:opacity-100 rounded p-1 -m-0.5 hover:bg-accent text-muted-foreground hover:text-foreground transition-all"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
                <DropdownMenuItem onClick={handleRunNow} disabled={runNow.isPending}>
                  <Play className="mr-2 h-4 w-4" />
                  Run now
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleToggleEnabled} disabled={updateProfile.isPending}>
                  <Power className="mr-2 h-4 w-4" />
                  {p.enabled ? "Disable" : "Enable"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleDuplicate} disabled={createProfile.isPending}>
                  <Copy className="mr-2 h-4 w-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-red-400 focus:text-red-400"
                  onClick={(e) => { e.stopPropagation(); setDeleteOpen(true); }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete profile?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{p.name}</strong> and also
              clears all {todayCount} seen listing{todayCount !== 1 ? "s" : ""} for
              today. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
