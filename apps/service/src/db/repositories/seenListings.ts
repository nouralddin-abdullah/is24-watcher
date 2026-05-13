import type { DB } from "../connection.js";
import type { ListingSlim } from "@is24/shared-types";

export interface SeenRow {
  profileId: number;
  exposeId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  lastModification: string | null;
  lastPrice: number | null;
  data: ListingSlim;
}

function rowToSeen(row: any): SeenRow {
  return {
    profileId: row.profile_id,
    exposeId: row.expose_id,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    lastModification: row.last_modification,
    lastPrice: row.last_price,
    data: JSON.parse(row.data_json),
  };
}

export class SeenListingsRepo {
  constructor(private readonly db: DB) {}

  upsert(profileId: number, listing: ListingSlim, meta: { modificationDate?: string; price?: number }): void {
    const now = new Date().toISOString();
    const existing = this.find(profileId, listing.id);
    if (existing) {
      this.db
        .prepare(
          `UPDATE seen_listings SET last_seen_at=?, last_modification=?, last_price=?, data_json=? WHERE profile_id=? AND expose_id=?`
        )
        .run(now, meta.modificationDate ?? existing.lastModification, meta.price ?? existing.lastPrice, JSON.stringify(listing), profileId, listing.id);
    } else {
      this.db
        .prepare(
          `INSERT INTO seen_listings (profile_id, expose_id, first_seen_at, last_seen_at, last_modification, last_price, data_json) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(profileId, listing.id, now, now, meta.modificationDate ?? null, meta.price ?? null, JSON.stringify(listing));
    }
  }

  find(profileId: number, exposeId: string): SeenRow | null {
    const row = this.db.prepare(`SELECT * FROM seen_listings WHERE profile_id=? AND expose_id=?`).get(profileId, exposeId);
    return row ? rowToSeen(row) : null;
  }

  findExposeIds(profileId: number): string[] {
    return this.db
      .prepare(`SELECT expose_id FROM seen_listings WHERE profile_id=? ORDER BY first_seen_at`)
      .all(profileId)
      .map((r: any) => r.expose_id as string);
  }

  deleteByProfile(profileId: number): void {
    this.db.prepare(`DELETE FROM seen_listings WHERE profile_id=?`).run(profileId);
  }
}
