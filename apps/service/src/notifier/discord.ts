import { request } from "undici";
import type { DiffEventKind, ListingSlim } from "@is24/shared-types";

const COLOR_NEW = 0x2ecc71;
const COLOR_UPDATED = 0xe67e22;

export interface SendOptions {
  retryDelayOverrideMs?: number;
  /** Discord role id to @mention in the message content. */
  mentionRoleId?: string;
}

export interface SendResult { status: number; }

function fmtPrice(n: number, currency: string) { return `${n.toFixed(2)} ${currency}/Monat`; }
function amenityRow(l: ListingSlim) {
  const out: string[] = [];
  if (l.hasBalcony) out.push("Balcony");
  if (l.hasGarden) out.push("Garden");
  if (l.hasKitchen) out.push("Kitchen");
  return out.length ? out.join(" • ") : "—";
}

function buildEmbed(kind: DiffEventKind, l: ListingSlim, profileName: string) {
  const address = [l.address.street, l.address.houseNumber, l.address.postcode, l.address.city]
    .filter(Boolean).join(" ").trim();
  return {
    title: l.title.slice(0, 256),
    url: l.url,
    color: kind === "new" ? COLOR_NEW : COLOR_UPDATED,
    fields: [
      { name: "Price", value: fmtPrice(l.price, l.currency), inline: true },
      { name: "Size", value: `${l.livingSpace} m²`, inline: true },
      { name: "Rooms", value: String(l.rooms), inline: true },
      { name: "Address", value: address || (l.address.quarter ?? "—"), inline: false },
      { name: "Energy class", value: l.energyClass ?? "—", inline: true },
      { name: "Amenities", value: amenityRow(l), inline: true },
    ],
    image: l.imageUrl ? { url: l.imageUrl } : undefined,
    footer: { text: `${profileName} • ${new Date().toISOString()}` },
  };
}

// Cap how long we'll wait on Discord's Retry-After. If they return a huge
// value (or the response itself hangs) we'd otherwise stall the entire tick
// for many minutes. Beyond this cap we give up on the listing.
const MAX_RETRY_AFTER_MS = 30_000;
const REQUEST_TIMEOUT_MS = 15_000;

export async function sendListingToDiscord(
  webhookUrl: string,
  kind: DiffEventKind,
  listing: ListingSlim,
  profileName: string,
  opts: SendOptions = {}
): Promise<SendResult> {
  const mention = opts.mentionRoleId ? `<@&${opts.mentionRoleId}> ` : "";
  const headline = kind === "new" ? "**Neu**" : "**Aktualisiert**";
  const body = JSON.stringify({
    content: `${mention}${headline}`,
    embeds: [buildEmbed(kind, listing, profileName)],
    // Ensure the role mention actually pings (Discord otherwise suppresses
    // arbitrary role mentions from webhooks).
    allowed_mentions: opts.mentionRoleId
      ? { parse: [], roles: [opts.mentionRoleId] }
      : { parse: [] },
  });

  const doPost = async () => request(webhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    headersTimeout: REQUEST_TIMEOUT_MS,
    bodyTimeout: REQUEST_TIMEOUT_MS,
  });

  let res = await doPost();
  if (res.statusCode === 429) {
    const retryAfterRaw = res.headers["retry-after"];
    const retryAfterSec = Number(Array.isArray(retryAfterRaw) ? retryAfterRaw[0] : retryAfterRaw ?? "1");
    const requestedWaitMs = Math.max(retryAfterSec, 1) * 1000;
    const wait = opts.retryDelayOverrideMs ?? Math.min(requestedWaitMs, MAX_RETRY_AFTER_MS);
    await res.body.dump();
    if (wait >= MAX_RETRY_AFTER_MS && opts.retryDelayOverrideMs == null) {
      // Discord wants us to wait longer than we're willing to. Give up on this
      // listing rather than block the tick — caller will record the failure.
      return { status: 429 };
    }
    await new Promise((r) => setTimeout(r, wait));
    res = await doPost();
  }
  await res.body.dump();
  return { status: res.statusCode };
}
