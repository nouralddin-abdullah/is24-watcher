// In browser dev: "/api" (proxied by Vite to 17324).
// In Electron prod: "http://127.0.0.1:17324" (direct, set via preload serviceUrl).
const w = (typeof window !== "undefined" ? window : {}) as Window & { api?: Window["api"] };
const BASE = (w.api?.serviceUrl as string | undefined) ?? "/api";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly body?: unknown) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "content-type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let body: unknown = null;
    try { body = await res.json(); } catch { /* ignore */ }
    const msg = (body as any)?.error ?? `HTTP ${res.status}`;
    throw new ApiError(res.status, msg, body);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  health:        () => request<{ ok: boolean; ts: string }>("/healthz"),
  status:        () => request<{ session: import("@is24/shared-types").SessionState; profiles: import("@is24/shared-types").ProfileSummary[] }>("/status"),
  listProfiles:  () => request<import("@is24/shared-types").Profile[]>("/profiles"),
  getProfile:    (id: number) => request<import("@is24/shared-types").Profile>(`/profiles/${id}`),
  createProfile: (input: import("@is24/shared-types").CreateProfileInput) => request<import("@is24/shared-types").Profile>("/profiles", { method: "POST", body: JSON.stringify(input) }),
  updateProfile: (id: number, patch: Partial<import("@is24/shared-types").CreateProfileInput>) => request<import("@is24/shared-types").Profile>(`/profiles/${id}`, { method: "PUT", body: JSON.stringify(patch) }),
  deleteProfile: (id: number) => request<void>(`/profiles/${id}`, { method: "DELETE" }),
  runNow:        (id: number) => request<{ counts: { new: number; updated: number; unchanged: number } }>(`/profiles/${id}/run-now`, { method: "POST" }),
  preview:       (filters: import("@is24/shared-types").ProfileFilters, sort?: number) => request<{ totalHits: number; sample: import("@is24/shared-types").ListingSlim[] }>("/profiles/preview", { method: "POST", body: JSON.stringify({ filters, sort }) }),
  history:       (params?: { profileId?: number; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.profileId) q.set("profileId", String(params.profileId));
    if (params?.limit) q.set("limit", String(params.limit));
    const s = q.toString();
    return request<any[]>(`/history${s ? `?${s}` : ""}`);
  },
  session:       () => request<import("@is24/shared-types").SessionState>("/session"),
  expireSession: () => request<import("@is24/shared-types").SessionState>("/session/expire", { method: "POST" }),
  openBrowser:   () => request<import("@is24/shared-types").SessionState>("/session/open-browser", { method: "POST" }),
  testWebhook:   (url: string) => request<{ status: number; ok: boolean }>("/webhooks/test", { method: "POST", body: JSON.stringify({ url }) }),
};
