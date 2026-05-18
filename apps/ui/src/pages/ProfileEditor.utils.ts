/**
 * ProfileEditor.utils.ts
 * Form state types, validation, and draft-persistence helpers for ProfileEditor.
 */
import type { Profile, ProfileFilters } from "@is24/shared-types";
import { DEFAULT_FILTERS, DEFAULT_INTERVAL_MINUTES, DEFAULT_SORT } from "@/lib/filterDefaults";

// ---------------------------------------------------------------------------
// Form state type
// ---------------------------------------------------------------------------

export interface FormState {
  name: string;
  filters: ProfileFilters;
  sort: number;
  intervalMinutes: number;
  webhookUrl: string;
  notifyUpdates: boolean;
  enabled: boolean;
  maxPagesPerTick: number;
  mentionRoleId: string;
}

export function stateFromProfile(p: Profile): FormState {
  return {
    name: p.name,
    filters: p.filters,
    sort: p.sort,
    intervalMinutes: p.intervalMinutes,
    webhookUrl: p.webhookUrl,
    notifyUpdates: p.notifyUpdates,
    enabled: p.enabled,
    maxPagesPerTick: p.maxPagesPerTick ?? 1,
    mentionRoleId: p.mentionRoleId ?? "",
  };
}

export const DEFAULT_STATE: FormState = {
  name: "",
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  intervalMinutes: DEFAULT_INTERVAL_MINUTES,
  webhookUrl: "",
  notifyUpdates: false,
  enabled: true,
  maxPagesPerTick: 1,
  mentionRoleId: "",
};

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const DISCORD_RE = /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//;

function validateWebhook(url: string): string | undefined {
  if (!url) return undefined;
  return DISCORD_RE.test(url) ? undefined : "Must be a Discord webhook URL";
}

function hasRangeError(r?: { min?: number; max?: number }): boolean {
  return r != null && r.min != null && r.max != null && r.min > r.max;
}

const ROLE_ID_RE = /^\d{6,32}$/;

export function getErrors(s: FormState): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!s.name.trim()) errs.name = "Profile name is required";
  if (s.filters.geocodes.length === 0) errs.geocodes = "At least one location is required";
  if (s.intervalMinutes < 5 || s.intervalMinutes > 360) errs.interval = "Must be between 5 and 360 minutes";
  const webhookErr = validateWebhook(s.webhookUrl);
  if (webhookErr) errs.webhookUrl = webhookErr;
  const roleIdTrimmed = (s.mentionRoleId ?? "").trim();
  if (roleIdTrimmed && !ROLE_ID_RE.test(roleIdTrimmed)) errs.mentionRoleId = "Role ID must be a numeric snowflake (6-32 digits)";
  const depth = s.maxPagesPerTick ?? 1;
  if (depth < 1 || depth > 100) errs.maxPagesPerTick = "Scan depth must be 1-100";
  if (hasRangeError(s.filters.price)) errs.price = "Minimum must not exceed maximum";
  if (hasRangeError(s.filters.rooms)) errs.rooms = "Minimum must not exceed maximum";
  if (hasRangeError(s.filters.livingspace)) errs.livingspace = "Minimum must not exceed maximum";
  if (hasRangeError(s.filters.floor)) errs.floor = "Minimum must not exceed maximum";
  if (hasRangeError(s.filters.constructionyear)) errs.constructionyear = "Minimum must not exceed maximum";
  return errs;
}

// ---------------------------------------------------------------------------
// Draft localStorage helpers
// Trade-off: We silently restore the draft without prompting if it is newer
// than the profile's updatedAt. A more polished UX would show a toast/banner
// asking the user to confirm, but that adds meaningful complexity for a small
// UX gain — this comment is intentional to document the shortcut.
// ---------------------------------------------------------------------------

function draftKey(id: string | undefined): string {
  return `is24-editor-draft-${id ?? "new"}`;
}

export function saveDraft(id: string | undefined, state: FormState): void {
  try {
    localStorage.setItem(draftKey(id), JSON.stringify({ state, savedAt: Date.now() }));
  } catch { /* storage full — silently ignore */ }
}

export function loadDraft(id: string | undefined, profileUpdatedAt: string | null | undefined): FormState | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    if (!raw) return null;
    const { state, savedAt } = JSON.parse(raw) as { state: Partial<FormState>; savedAt: number };
    if (profileUpdatedAt && new Date(profileUpdatedAt).getTime() > savedAt) return null;
    // Fill in any fields added by schema changes after this draft was saved,
    // so the form never ends up with undefined values that break inputs.
    return { ...DEFAULT_STATE, ...state } as FormState;
  } catch { return null; }
}

export function clearDraft(id: string | undefined): void {
  try { localStorage.removeItem(draftKey(id)); } catch { /* ignore */ }
}
