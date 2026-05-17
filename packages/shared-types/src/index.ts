export type PriceType = "rentpermonth" | "calculatedtotalrent";
export type Equipment =
  | "balcony" | "garden" | "parking" | "builtinkitchen"
  | "passengerelevator" | "cellar" | "guesttoilet" | "handicappedaccessible";
export type ApartmentType =
  | "apartment" | "loft" | "maisonette" | "penthouse" | "terraced_flat"
  | "ground_floor" | "raised_ground_floor" | "half_basement" | "roof_storey" | "other";
export type PetsAllowed = "yes" | "no" | "negotiable";
export type EnergyEfficiencyClass =
  | "a_plus" | "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h";
export type ExclusionCriterion = "project_listing" | "swap_flat";

export interface Range<T = number> {
  min?: T;
  max?: T;
}

export interface ProfileFilters {
  geocodes: string[];
  price: Range<number>;
  pricetype: PriceType;
  rooms?: Range<number>;
  livingspace?: Range<number>;
  constructionyear?: Range<number>;
  floor?: Range<number>;
  equipment?: Equipment[];
  apartmenttype?: ApartmentType[];
  heatingtype?: string[];
  petsallowed?: PetsAllowed[];
  energyefficiencyclass?: EnergyEfficiencyClass[];
  exclusioncriteria?: ExclusionCriterion[];
  haspromotion?: boolean;
  newbuilding?: boolean;
  firstactivation?: 1 | 3 | 7 | 14 | 30;
  noprovision?: boolean;
  /** Only show listings that REQUIRE a WBS certificate. */
  wbs?: boolean;
  /** Hide listings that require a WBS certificate. Mutually exclusive with `wbs`. */
  hideWbs?: boolean;
  minimuminternetspeed?: 100000 | 250000 | 1000000;
}

export interface ListingSlim {
  id: string;
  title: string;
  type: string;
  price: number;
  currency: string;
  totalRent?: number;
  livingSpace: number;
  rooms: number;
  address: {
    street?: string;
    houseNumber?: string;
    postcode?: string;
    city?: string;
    quarter?: string;
    latitude?: number;
    longitude?: number;
  };
  energyClass?: string;
  hasBalcony?: boolean;
  hasGarden?: boolean;
  hasKitchen?: boolean;
  constructionYear?: number;
  privateOffer?: boolean;
  realtor?: string;
  imageUrl?: string;
  publishDate?: string;
  modificationDate?: string;
  url: string;
}

export interface ProfileSummary {
  id: number;
  name: string;
  enabled: boolean;
  intervalMinutes: number;
  lastRunAt: string | null;
  lastRunStatus: "ok" | "session_expired" | "rate_limited" | "error" | null;
  lastRunMessage: string | null;
}

export interface Profile extends ProfileSummary {
  filters: ProfileFilters;
  sort: number;
  webhookUrl: string;
  notifyUpdates: boolean;
  /** How many pages of 20 listings to scan per tick. 1..5, default 1. */
  maxPagesPerTick: number;
  /** Discord role id to @mention in webhook posts. Empty/omitted = no mention. */
  mentionRoleId?: string;
}

export interface CreateProfileInput {
  name: string;
  enabled?: boolean;
  filters: ProfileFilters;
  sort?: number;
  intervalMinutes: number;
  webhookUrl: string;
  notifyUpdates?: boolean;
  maxPagesPerTick?: number;
  mentionRoleId?: string;
}

export type SessionStatus = "ok" | "expired" | "reauth_in_progress";

export interface SessionState {
  status: SessionStatus;
  updatedAt: string | null;
  userAgent: string | null;
}

export interface IS24Cookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  expires?: number;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}

export type DiffEventKind = "new" | "updated" | "unchanged";

export interface DiffEvent {
  kind: DiffEventKind;
  listing: ListingSlim;
  previous?: { price?: number; modificationDate?: string };
}

export type WSEvent =
  | { type: "tick.started"; profileId: number; at: string }
  | { type: "tick.finished"; profileId: number; at: string; counts: { new: number; updated: number; unchanged: number } }
  | { type: "session.expired"; at: string }
  | { type: "session.changed"; status: SessionStatus; at: string }
  | { type: "notification.sent"; profileId: number; exposeId: string; kind: DiffEventKind; at: string }
  | { type: "notification.failed"; profileId: number; exposeId: string; kind: DiffEventKind; reason: string; at: string }
  | { type: "log"; level: "debug" | "info" | "warn" | "error"; message: string; at: string };
