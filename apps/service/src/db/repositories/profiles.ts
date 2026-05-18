import type { DB } from "../connection.js";
import type { CreateProfileInput, Profile, ProfileFilters } from "@is24/shared-types";

type RunStatus = "ok" | "session_expired" | "rate_limited" | "error";

function rowToProfile(row: any): Profile {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled === 1,
    filters: JSON.parse(row.filters_json) as ProfileFilters,
    sort: row.sort,
    intervalMinutes: row.interval_minutes,
    webhookUrl: row.webhook_url,
    notifyUpdates: row.notify_updates === 1,
    maxPagesPerTick: row.max_pages_per_tick ?? 1,
    mentionRoleId: row.mention_role_id ?? undefined,
    lastRunAt: row.last_run_at,
    lastRunStatus: row.last_run_status,
    lastRunMessage: row.last_run_message,
  };
}

export class ProfilesRepo {
  constructor(private readonly db: DB) {}

  create(input: CreateProfileInput): Profile {
    const now = new Date().toISOString();
    const info = this.db
      .prepare(
        `INSERT INTO profiles (name, enabled, filters_json, sort, interval_minutes, webhook_url, notify_updates, max_pages_per_tick, mention_role_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.name,
        input.enabled === false ? 0 : 1,
        JSON.stringify(input.filters),
        input.sort ?? 2,
        input.intervalMinutes,
        input.webhookUrl,
        input.notifyUpdates ? 1 : 0,
        clampPages(input.maxPagesPerTick),
        normalizeRoleId(input.mentionRoleId),
        now,
        now
      );
    return this.findById(Number(info.lastInsertRowid))!;
  }

  findById(id: number): Profile | null {
    const row = this.db.prepare("SELECT * FROM profiles WHERE id = ?").get(id);
    return row ? rowToProfile(row) : null;
  }

  list(): Profile[] {
    const rows = this.db.prepare("SELECT * FROM profiles ORDER BY id").all();
    return rows.map(rowToProfile);
  }

  update(id: number, patch: Partial<CreateProfileInput>): void {
    const current = this.findById(id);
    if (!current) throw new Error(`profile ${id} not found`);
    const merged = {
      name: patch.name ?? current.name,
      enabled: patch.enabled === undefined ? current.enabled : patch.enabled,
      filters: patch.filters ?? current.filters,
      sort: patch.sort ?? current.sort,
      intervalMinutes: patch.intervalMinutes ?? current.intervalMinutes,
      webhookUrl: patch.webhookUrl ?? current.webhookUrl,
      notifyUpdates: patch.notifyUpdates === undefined ? current.notifyUpdates : patch.notifyUpdates,
      maxPagesPerTick: patch.maxPagesPerTick ?? current.maxPagesPerTick,
      mentionRoleId: patch.mentionRoleId === undefined ? current.mentionRoleId : patch.mentionRoleId,
    };
    this.db
      .prepare(
        `UPDATE profiles SET name=?, enabled=?, filters_json=?, sort=?, interval_minutes=?, webhook_url=?, notify_updates=?, max_pages_per_tick=?, mention_role_id=?, updated_at=? WHERE id=?`
      )
      .run(
        merged.name,
        merged.enabled ? 1 : 0,
        JSON.stringify(merged.filters),
        merged.sort,
        merged.intervalMinutes,
        merged.webhookUrl,
        merged.notifyUpdates ? 1 : 0,
        clampPages(merged.maxPagesPerTick),
        normalizeRoleId(merged.mentionRoleId),
        new Date().toISOString(),
        id
      );
  }

  delete(id: number): void {
    this.db.prepare("DELETE FROM profiles WHERE id = ?").run(id);
  }

  markRun(id: number, status: RunStatus, message: string | null): void {
    this.db
      .prepare(`UPDATE profiles SET last_run_at=?, last_run_status=?, last_run_message=?, updated_at=? WHERE id=?`)
      .run(new Date().toISOString(), status, message, new Date().toISOString(), id);
  }
}

function clampPages(n: number | undefined): number {
  const v = n ?? 1;
  return Math.max(1, Math.min(100, Math.floor(v)));
}

function normalizeRoleId(id: string | undefined | null): string | null {
  if (!id) return null;
  const trimmed = String(id).trim();
  return trimmed || null;
}
