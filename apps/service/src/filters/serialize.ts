import type { ProfileFilters, Range } from "@is24/shared-types";

const BASE = "https://www.immobilienscout24.de/Suche/de/berlin/berlin/wohnung-mieten";

function rangeStr(r?: Range<number>): string | undefined {
  if (!r || (r.min === undefined && r.max === undefined)) return undefined;
  const min = r.min === undefined ? "" : r.min.toFixed(1);
  const max = r.max === undefined ? "" : r.max.toFixed(1);
  return `${min}-${max}`;
}

function rangeStrInt(r?: Range<number>): string | undefined {
  if (!r || (r.min === undefined && r.max === undefined)) return undefined;
  const min = r.min === undefined ? "" : String(r.min);
  const max = r.max === undefined ? "" : String(r.max);
  return `${min}-${max}`;
}

export function serializeFilters(f: ProfileFilters): URLSearchParams {
  const p = new URLSearchParams();
  p.set("realestatetype", "apartmentrent");
  if (f.geocodes.length) p.set("geocodes", f.geocodes.join(","));

  const price = rangeStr(f.price);
  if (price) p.set("price", price);
  p.set("pricetype", f.pricetype);

  const rooms = rangeStr(f.rooms);
  if (rooms) p.set("numberofrooms", rooms);

  const space = rangeStr(f.livingspace);
  if (space) p.set("livingspace", space);

  const year = rangeStrInt(f.constructionyear);
  if (year) p.set("constructionyear", year);

  const floor = rangeStrInt(f.floor);
  if (floor) p.set("floor", floor);

  if (f.equipment?.length) p.set("equipment", f.equipment.join(","));
  if (f.apartmenttype?.length) p.set("apartmenttype", f.apartmenttype.join(","));
  if (f.heatingtype?.length) p.set("heatingtype", f.heatingtype.join(","));
  if (f.petsallowed?.length) p.set("petsallowed", f.petsallowed.join(","));
  if (f.energyefficiencyclass?.length) p.set("energyefficiencyclass", f.energyefficiencyclass.join(","));
  if (f.exclusioncriteria?.length) p.set("exclusioncriteria", f.exclusioncriteria.join(","));

  if (f.haspromotion === true) p.set("haspromotion", "true");
  if (f.newbuilding === true) p.set("newbuilding", "true");
  if (f.noprovision === true) p.set("noprovision", "true");
  // Mutually exclusive: `wbs` (only-WBS) wins over `hideWbs` if both true.
  if (f.wbs === true) p.set("wbs", "true");
  else if (f.hideWbs === true) p.set("wbs", "false");
  if (f.firstactivation) p.set("firstactivation", String(f.firstactivation));
  if (f.minimuminternetspeed) p.set("minimuminternetspeed", String(f.minimuminternetspeed));

  return p;
}

export interface SearchUrlOpts { sort: number; pageNumber: number; pageSize: number; }

export function buildSearchUrl(f: ProfileFilters, opts: SearchUrlOpts): string {
  const p = serializeFilters(f);
  p.set("sorting", String(opts.sort));
  p.set("pagenumber", String(opts.pageNumber));
  p.set("pagesize", String(opts.pageSize));
  return `${BASE}?${p.toString()}`;
}
