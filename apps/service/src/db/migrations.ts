export interface Migration { id: number; sql: string; }

export const MIGRATIONS: Migration[] = [
  {
    id: 1,
    sql: `
      CREATE TABLE IF NOT EXISTS profiles (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        filters_json TEXT NOT NULL,
        sort INTEGER NOT NULL DEFAULT 2,
        interval_minutes INTEGER NOT NULL DEFAULT 60,
        webhook_url TEXT NOT NULL,
        notify_updates INTEGER NOT NULL DEFAULT 0,
        last_run_at TEXT,
        last_run_status TEXT,
        last_run_message TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS seen_listings (
        profile_id INTEGER NOT NULL,
        expose_id TEXT NOT NULL,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        last_modification TEXT,
        last_price REAL,
        data_json TEXT NOT NULL,
        PRIMARY KEY (profile_id, expose_id)
      );
      CREATE INDEX IF NOT EXISTS idx_seen_profile ON seen_listings(profile_id);
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY,
        profile_id INTEGER NOT NULL,
        expose_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        webhook_status INTEGER,
        error_message TEXT,
        sent_at TEXT NOT NULL,
        FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_notif_profile_sent ON notifications(profile_id, sent_at);
      CREATE TABLE IF NOT EXISTS session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        cookies_json TEXT,
        user_agent TEXT,
        updated_at TEXT,
        status TEXT NOT NULL
      );
      INSERT OR IGNORE INTO session (id, status) VALUES (1, 'expired');
      CREATE TABLE IF NOT EXISTS app_log (
        id INTEGER PRIMARY KEY,
        level TEXT NOT NULL,
        message TEXT NOT NULL,
        meta_json TEXT,
        ts TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_log_ts ON app_log(ts);
      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `,
  },
  {
    id: 2,
    sql: `
      ALTER TABLE profiles ADD COLUMN max_pages_per_tick INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE profiles ADD COLUMN mention_role_id TEXT;
    `,
  },
];
