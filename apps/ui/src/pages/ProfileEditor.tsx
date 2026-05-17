import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Profile, ProfileFilters } from "@is24/shared-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EditorSection } from "@/components/editor/EditorSection";
import { LiveCount } from "@/components/editor/LiveCount";
import { useProfile, useCreateProfile, useUpdateProfile, useDeleteProfile, useRunNow } from "@/api/queries";
import { LocationTree } from "@/components/LocationTree";
import { FilterSections } from "@/pages/ProfileEditor.sections";
import { DeleteDialog } from "@/pages/ProfileEditor.dialogs";
import {
  DEFAULT_STATE, stateFromProfile, getErrors,
  saveDraft, loadDraft, clearDraft,
  type FormState,
} from "@/pages/ProfileEditor.utils";

export function ProfileEditor() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const profileId = isNew ? null : Number(id);
  const navigate = useNavigate();

  const { data: profile, isLoading } = useProfile(profileId);
  const createProfile = useCreateProfile();
  const updateProfile = useUpdateProfile();
  const deleteProfile = useDeleteProfile();
  const runNow = useRunNow();

  const [form, setForm] = useState<FormState>(DEFAULT_STATE);
  const [initial, setInitial] = useState<FormState>(DEFAULT_STATE);
  const [initialized, setInitialized] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [runResult, setRunResult] = useState<string | null>(null);

  // Initialize form. For NEW profile creation we never restore a draft —
  // the workflow is short, and stale drafts from prior unsaved attempts
  // were causing "+ New profile" to show data from existing profiles.
  // Drafts only apply to editing existing profiles (longer sessions).
  useEffect(() => {
    if (isNew) {
      // Wipe any stale "new" draft from prior sessions.
      clearDraft("new");
      setForm(DEFAULT_STATE);
      setInitial(DEFAULT_STATE);
      setInitialized(true);
      return;
    }
    if (!profile) return;
    const base = stateFromProfile(profile);
    const draft = loadDraft(id, (profile as Profile & { updatedAt?: string }).updatedAt ?? null);
    const isEmptyOrEqual = !draft || JSON.stringify(draft) === JSON.stringify(DEFAULT_STATE) || JSON.stringify(draft) === JSON.stringify(base);
    setForm(isEmptyOrEqual ? base : draft!);
    setInitial(base);
    setInitialized(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, isNew]);

  // Persist draft on every change — but only after first initialization
  // AND only for existing profiles (we deliberately don't autosave drafts
  // for new-profile creation; see init effect for rationale).
  useEffect(() => {
    if (!initialized || isNew) return;
    saveDraft(id, form);
  }, [form, id, isNew, initialized]);

  const errors = getErrors(form);
  const isDirty = JSON.stringify(form) !== JSON.stringify(initial);
  const isInvalid = Object.keys(errors).length > 0;
  const isSaving = createProfile.isPending || updateProfile.isPending;

  function patchFilters(patch: Partial<ProfileFilters>) {
    setForm((f) => ({ ...f, filters: { ...f.filters, ...patch } }));
  }

  async function handleSave() {
    if (isInvalid) {
      const first = Object.values(errors)[0];
      toast.error("Cannot save", { description: first ?? "Fix the errors highlighted in the form." });
      return;
    }
    if (isSaving) return;
    const input = {
      name: form.name.trim(), filters: form.filters, sort: form.sort,
      intervalMinutes: form.intervalMinutes, webhookUrl: form.webhookUrl,
      notifyUpdates: form.notifyUpdates, enabled: form.enabled,
      maxPagesPerTick: form.maxPagesPerTick,
      mentionRoleId: form.mentionRoleId.trim() || undefined,
    };
    try {
      if (isNew) {
        const p = await createProfile.mutateAsync(input);
        clearDraft("new");
        toast.success(`Profile "${p.name}" created`);
        navigate(`/profiles/${p.id}`);
      } else {
        await updateProfile.mutateAsync({ id: profileId!, patch: input });
        clearDraft(id);
        toast.success("Profile saved");
        navigate("/");
      }
    } catch (err) {
      const msg = (err as Error)?.message ?? "Unknown error";
      toast.error("Save failed", { description: msg });
      // Don't navigate or clear the draft — keep their work intact.
    }
  }

  function handleCancel() {
    if (isDirty && !window.confirm("Discard unsaved changes?")) return;
    navigate("/");
  }

  async function handleRunNow() {
    if (!profileId) return;
    const result = await runNow.mutateAsync(profileId);
    setRunResult(`Done — ${result.counts.new} new, ${result.counts.updated} updated, ${result.counts.unchanged} unchanged.`);
    setTimeout(() => setRunResult(null), 6000);
  }

  async function handleDelete() {
    await deleteProfile.mutateAsync(profileId!);
    clearDraft(id);
    navigate("/");
  }

  if (isLoading && !isNew) {
    return <div className="p-8 text-muted-foreground text-sm">Loading profile…</div>;
  }

  return (
    <div className="flex flex-col min-h-[100dvh] bg-background">
      {/* ── Sticky header ──────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto max-w-3xl px-4 py-3 flex items-center gap-3 flex-wrap">
          <Button variant="ghost" size="icon" onClick={handleCancel} aria-label="Back to dashboard">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <Input
            id="profile-name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Profile name…"
            className="flex-1 min-w-[160px] h-9 text-sm font-medium"
            aria-label="Profile name"
            aria-describedby={errors.name ? "name-err" : undefined}
          />
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <LiveCount filters={form.filters} sort={form.sort} />
            <Button variant="outline" size="sm" onClick={handleCancel}>Cancel</Button>
            <Button
              size="sm"
              disabled={isSaving || (!isDirty && !isNew)}
              onClick={handleSave}
              title={isInvalid ? "Fix highlighted errors before saving" : !isDirty ? "No changes to save" : undefined}
            >
              {isSaving ? "Saving…" : "Save"}
            </Button>
            {!isNew && (
              <>
                <Button variant="secondary" size="sm" disabled={runNow.isPending} onClick={handleRunNow}>
                  {runNow.isPending ? "Running…" : "Run now"}
                </Button>
                <Button
                  variant="ghost" size="icon"
                  className="text-destructive hover:bg-destructive/10"
                  aria-label="Delete profile"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
        {errors.name && (
          <p id="name-err" role="alert" className="px-4 pb-2 text-xs text-destructive mx-auto max-w-3xl">
            {errors.name}
          </p>
        )}
        {runResult && (
          <p role="status" className="px-4 pb-2 text-xs text-emerald-600 dark:text-emerald-400 mx-auto max-w-3xl">
            {runResult}
          </p>
        )}
      </header>

      {/* ── Form sections ──────────────────────────────────────────────────── */}
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6 space-y-3">
        <EditorSection title="Location" icon={<MapPin className="h-4 w-4" />} defaultOpen>
          <LocationTree value={form.filters.geocodes} onChange={(v) => patchFilters({ geocodes: v })} />
          {form.filters.geocodes.length === 0 && (
            <p role="alert" className="text-xs text-amber-600 dark:text-amber-400">
              Pick at least one location — IS24 requires it.
            </p>
          )}
        </EditorSection>
        <FilterSections form={form} setForm={setForm} patchFilters={patchFilters} errors={errors} />
      </main>

      {!isNew && (
        <DeleteDialog
          open={deleteOpen} onOpenChange={setDeleteOpen}
          profileName={form.name} onConfirm={handleDelete} isDeleting={deleteProfile.isPending}
        />
      )}
    </div>
  );
}
