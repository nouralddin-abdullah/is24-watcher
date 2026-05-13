import type { DB } from "../connection.js";

export interface NotificationRow {
  id: number;
  profileId: number;
  exposeId: string;
  kind: "new" | "updated";
  webhookStatus: number | null;
  errorMessage: string | null;
  sentAt: string;
}

function rowToNotif(row: any): NotificationRow {
  return {
    id: row.id,
    profileId: row.profile_id,
    exposeId: row.expose_id,
    kind: row.kind,
    webhookStatus: row.webhook_status,
    errorMessage: row.error_message,
    sentAt: row.sent_at,
  };
}

export class NotificationsRepo {
  constructor(private readonly db: DB) {}

  insert(input: { profileId: number; exposeId: string; kind: "new" | "updated"; webhookStatus: number | null; errorMessage: string | null }): NotificationRow {
    const sentAt = new Date().toISOString();
    const info = this.db
      .prepare(`INSERT INTO notifications (profile_id, expose_id, kind, webhook_status, error_message, sent_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(input.profileId, input.exposeId, input.kind, input.webhookStatus, input.errorMessage, sentAt);
    return this.findById(Number(info.lastInsertRowid))!;
  }

  findById(id: number): NotificationRow | null {
    const row = this.db.prepare(`SELECT * FROM notifications WHERE id=?`).get(id);
    return row ? rowToNotif(row) : null;
  }

  listSince(profileId: number, sinceIso: string): NotificationRow[] {
    return this.db
      .prepare(`SELECT * FROM notifications WHERE profile_id=? AND sent_at>=? ORDER BY sent_at DESC`)
      .all(profileId, sinceIso)
      .map(rowToNotif);
  }

  listRecent(limit = 200): NotificationRow[] {
    return this.db
      .prepare(`SELECT * FROM notifications ORDER BY sent_at DESC LIMIT ?`)
      .all(limit)
      .map(rowToNotif);
  }
}
