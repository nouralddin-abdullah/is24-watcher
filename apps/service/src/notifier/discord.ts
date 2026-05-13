import { request } from "undici";
import type { DiffEventKind, ListingSlim } from "@is24/shared-types";

const COLOR_NEW = 0x2ecc71;
const COLOR_UPDATED = 0xe67e22;

export interface SendOptions {
  retryDelayOverrideMs?: number;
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

export async function sendListingToDiscord(
  webhookUrl: string,
  kind: DiffEventKind,
  listing: ListingSlim,
  profileName: string,
  opts: SendOptions = {}
): Promise<SendResult> {
  const body = JSON.stringify({
    content: kind === "new" ? "**Neu**" : "**Aktualisiert**",
    embeds: [buildEmbed(kind, listing, profileName)],
  });

  const doPost = async () => request(webhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });

  let res = await doPost();
  if (res.statusCode === 429) {
    const retryAfter = Number(res.headers["retry-after"] ?? "1");
    const wait = opts.retryDelayOverrideMs ?? Math.max(retryAfter, 1) * 1000;
    await new Promise((r) => setTimeout(r, wait));
    await res.body.dump();
    res = await doPost();
  }
  await res.body.dump();
  return { status: res.statusCode };
}
