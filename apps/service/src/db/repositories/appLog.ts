import type { DB } from "../connection.js";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogRow {
  id: number;
  level: LogLevel;
  message: string;
  meta: unknown;
  ts: string;
}

export class AppLogRepo {
  constructor(private readonly db: DB) {}

  write(level: LogLevel, message: string, meta?: unknown): void {
    this.db
      .prepare(`INSERT INTO app_log (level, message, meta_json, ts) VALUES (?, ?, ?, ?)`)
      .run(level, message, meta === undefined ? null : JSON.stringify(meta), new Date().toISOString());
  }

  recent(limit = 200): LogRow[] {
    return this.db
      .prepare(`SELECT * FROM app_log ORDER BY ts DESC LIMIT ?`)
      .all(limit)
      .map((r: any) => ({ id: r.id, level: r.level, message: r.message, meta: r.meta_json ? JSON.parse(r.meta_json) : null, ts: r.ts }));
  }
}
