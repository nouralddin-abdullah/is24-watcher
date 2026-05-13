import type { ListingSlim } from "@is24/shared-types";

export interface Paging {
  pageNumber: number;
  pageSize: number;
  numberOfPages: number;
  numberOfHits: number;
  numberOfListings: number;
  nextHref: string | null;
}

export interface ParsedSearchResponse {
  listings: ListingSlim[];
  paging: Paging;
}

function bool(v: unknown): boolean | undefined {
  if (v === "true" || v === true) return true;
  if (v === "false" || v === false) return false;
  return undefined;
}

function pickImage(galleryAttachments: any): string | undefined {
  if (!Array.isArray(galleryAttachments)) return undefined;
  for (const a of galleryAttachments) {
    const href = a?.attachment?.["@xlink.href"];
    if (typeof href === "string" && href) return href;
  }
  return undefined;
}

export function parseSearchResponse(raw: string): ParsedSearchResponse {
  const json = JSON.parse(raw);
  const list = json?.searchResponseModel?.["resultlist.resultlist"];
  if (!list) throw new Error("malformed response: missing resultlist.resultlist");

  const paging = list.paging ?? {};
  const entriesContainer = list.resultlistEntries?.[0]?.resultlistEntry ?? [];
  const entries: any[] = Array.isArray(entriesContainer) ? entriesContainer : [entriesContainer];

  const listings: ListingSlim[] = entries
    .filter((e) => e && e["@id"])
    .map((e) => {
      const r = e["resultlist.realEstate"] ?? {};
      const addr = r.address ?? {};
      const coord = addr.wgs84Coordinate ?? {};
      const id = String(e["@id"]);
      return {
        id,
        title: String(r.title ?? "").trim(),
        type: r["@xsi.type"] ?? "search:Unknown",
        price: Number(r.price?.value ?? 0),
        currency: r.price?.currency ?? "EUR",
        totalRent: r.calculatedTotalRent?.totalRent?.value ?? r.calculatedTotalRent?.value ?? undefined,
        livingSpace: Number(r.livingSpace ?? 0),
        rooms: Number(r.numberOfRooms ?? 0),
        address: {
          street: addr.street,
          houseNumber: addr.houseNumber,
          postcode: addr.postcode,
          city: addr.city,
          quarter: addr.quarter,
          latitude: coord.latitude !== undefined ? Number(coord.latitude) : undefined,
          longitude: coord.longitude !== undefined ? Number(coord.longitude) : undefined,
        },
        energyClass: r.energyEfficiencyClass,
        hasBalcony: bool(r.balcony),
        hasGarden: bool(r.garden),
        hasKitchen: bool(r.builtInKitchen),
        constructionYear: r.constructionYear ? Number(r.constructionYear) : undefined,
        privateOffer: bool(r.privateOffer),
        realtor: r.realtorCompanyName ?? r.contactDetails?.company,
        imageUrl: pickImage(r.galleryAttachments),
        publishDate: e["@publishDate"],
        modificationDate: e["@modification"],
        url: `https://www.immobilienscout24.de/expose/${id}`,
      };
    });

  return {
    listings,
    paging: {
      pageNumber: Number(paging.pageNumber ?? 1),
      pageSize: Number(paging.pageSize ?? 20),
      numberOfPages: Number(paging.numberOfPages ?? 1),
      numberOfHits: Number(paging.numberOfHits ?? 0),
      numberOfListings: Number(paging.numberOfListings ?? 0),
      nextHref: paging.next?.["@xlink.href"] ?? null,
    },
  };
}
