import { describe, it, expect } from "vitest";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { sendListingToDiscord } from "../../src/notifier/discord.js";
import type { ListingSlim } from "@is24/shared-types";

const listing: ListingSlim = {
  id: "12345",
  title: "Schoene Wohnung",
  type: "search:ApartmentRent",
  price: 420,
  currency: "EUR",
  livingSpace: 50,
  rooms: 2,
  address: { quarter: "Mitte (Mitte)", street: "Hauptstr.", houseNumber: "1", city: "Berlin", postcode: "10115" },
  energyClass: "B",
  hasBalcony: true,
  hasKitchen: true,
  imageUrl: "https://example.com/img.jpg",
  url: "https://www.immobilienscout24.de/expose/12345",
};

function fakeDiscord(statusPerCall: number[]) {
  let i = 0;
  const bodies: any[] = [];
  return new Promise<{ url: string; close: () => Promise<void>; bodies: any[] }>((resolve) => {
    const srv = createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        bodies.push(JSON.parse(raw));
        const code = statusPerCall[i] ?? statusPerCall[statusPerCall.length - 1]!;
        i++;
        if (code === 429) {
          res.statusCode = 429;
          res.setHeader("Retry-After", "0");
          res.end(JSON.stringify({ message: "rate limited" }));
        } else {
          res.statusCode = code;
          res.end("");
        }
      });
    });
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as AddressInfo).port;
      resolve({ url: `http://127.0.0.1:${port}/webhook`, close: () => new Promise((r) => srv.close(() => r())), bodies });
    });
  });
}

describe("sendListingToDiscord", () => {
  it("posts an embed with key fields and gets 204", async () => {
    const fake = await fakeDiscord([204]);
    try {
      const r = await sendListingToDiscord(fake.url, "new", listing, "Berlin cheap");
      expect(r.status).toBe(204);
      expect(fake.bodies[0].embeds[0].title).toContain("Schoene Wohnung");
      expect(fake.bodies[0].embeds[0].url).toBe(listing.url);
      const fieldNames = fake.bodies[0].embeds[0].fields.map((f: any) => f.name);
      expect(fieldNames).toContain("Price");
      expect(fieldNames).toContain("Size");
      expect(fieldNames).toContain("Rooms");
    } finally { await fake.close(); }
  });

  it("retries once on 429 and succeeds", async () => {
    const fake = await fakeDiscord([429, 204]);
    try {
      const r = await sendListingToDiscord(fake.url, "new", listing, "Berlin cheap", { retryDelayOverrideMs: 5 });
      expect(r.status).toBe(204);
      expect(fake.bodies.length).toBe(2);
    } finally { await fake.close(); }
  });
});
