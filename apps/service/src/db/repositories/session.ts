import type { DB } from "../connection.js";
import type { IS24Cookie, SessionState, SessionStatus } from "@is24/shared-types";

export class SessionRepo {
  constructor(private readonly db: DB) {}

  read(): SessionState {
    const row = this.db.prepare(`SELECT status, updated_at, user_agent FROM session WHERE id=1`).get() as any;
    return { status: row.status as SessionStatus, updatedAt: row.updated_at, userAgent: row.user_agent };
  }

  getCookies(): IS24Cookie[] {
    const row = this.db.prepare(`SELECT cookies_json FROM session WHERE id=1`).get() as any;
    return row?.cookies_json ? (JSON.parse(row.cookies_json) as IS24Cookie[]) : [];
  }

  applyCookies(cookies: IS24Cookie[], userAgent: string): void {
    this.db
      .prepare(`UPDATE session SET cookies_json=?, user_agent=?, updated_at=?, status='ok' WHERE id=1`)
      .run(JSON.stringify(cookies), userAgent, new Date().toISOString());
  }

  setStatus(status: SessionStatus): void {
    this.db
      .prepare(`UPDATE session SET status=?, updated_at=? WHERE id=1`)
      .run(status, new Date().toISOString());
  }

  expire(): void {
    this.setStatus("expired");
  }
}
