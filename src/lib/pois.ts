// Everyday places visitors need (mosques, toilets, ATMs…), taken from OpenStreetMap.
// OpenStreetMap data is free for commercial use under the ODbL, with the credit shown on the map.

export const POI_CATS = ["mosque", "toilets", "atm", "food", "fuel", "health", "heritage", "shop", "police"] as const;
export type PoiCat = (typeof POI_CATS)[number];

export const POI_ICON: Record<PoiCat, string> = {
  mosque: "🕌", toilets: "🚻", atm: "🏧", food: "🍽️", fuel: "⛽", health: "🏥", heritage: "🏛️", shop: "🛒", police: "🚓",
};

/** Words for "find near me" in Google Maps search. */
export const POI_SEARCH: Record<PoiCat, string> = {
  mosque: "mosque", toilets: "public toilets", atm: "ATM", food: "restaurants", fuel: "petrol station",
  health: "hospital", heritage: "tourist attractions", shop: "supermarket", police: "police station",
};

/** Al Dhafra region (south, west, north, east). */
export const AL_DHAFRA_BBOX = [22.6, 51.5, 24.3, 54.4] as const;

export type Poi = { id: string; cat: PoiCat; name: string; nameAr: string; nameEn: string; lat: number; lng: number };

export function overpassQuery(bbox: readonly [number, number, number, number] = AL_DHAFRA_BBOX) {
  const b = bbox.join(",");
  return `[out:json][timeout:120];
(
  nwr["amenity"~"^(place_of_worship|toilets|atm|bank|restaurant|cafe|fast_food|fuel|hospital|clinic|pharmacy|police)$"](${b});
  nwr["historic"](${b});
  nwr["tourism"~"^(attraction|museum|viewpoint)$"](${b});
  nwr["shop"~"^(supermarket|convenience|mall)$"](${b});
);
out center tags;`;
}

export function categorize(tags: Record<string, string>): PoiCat | null {
  const a = tags.amenity;
  if (a === "place_of_worship") return tags.religion === "muslim" ? "mosque" : null;
  if (a === "toilets") return "toilets";
  if (a === "atm" || (a === "bank" && tags.atm === "yes")) return "atm";
  if (a === "restaurant" || a === "cafe" || a === "fast_food") return "food";
  if (a === "fuel") return "fuel";
  if (a === "hospital" || a === "clinic" || a === "pharmacy") return "health";
  if (a === "police") return "police";
  if (tags.historic || ["attraction", "museum", "viewpoint"].includes(tags.tourism)) return "heritage";
  if (["supermarket", "convenience", "mall"].includes(tags.shop)) return "shop";
  return null;
}

type OverpassElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export function parseOverpass(json: { elements?: OverpassElement[] }): Poi[] {
  const out: Poi[] = [];
  for (const e of json.elements ?? []) {
    const tags = e.tags ?? {};
    const cat = categorize(tags);
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    if (!cat || typeof lat !== "number" || typeof lng !== "number") continue;
    out.push({
      id: `${e.type[0]}${e.id}`, cat, lat, lng,
      name: (tags.name ?? "").slice(0, 120), nameAr: (tags["name:ar"] ?? "").slice(0, 120), nameEn: (tags["name:en"] ?? "").slice(0, 120),
    });
  }
  return out;
}

/** The name to show in the visitor's language. */
export function poiName(p: Pick<Poi, "name" | "nameAr" | "nameEn">, lang: string) {
  if (lang === "ar") return p.nameAr || p.name || p.nameEn;
  return p.nameEn || p.name || p.nameAr;
}

/**
 * Groups points that sit close together on screen, so a zoomed-out map shows one
 * bubble with a count instead of a pile of pins. `toPx` gives the point's screen spot.
 */
export function gridCluster<T>(items: T[], toPx: (t: T) => { x: number; y: number }, cell: number): T[][] {
  const groups = new Map<string, T[]>();
  for (const t of items) {
    const { x, y } = toPx(t);
    const key = `${Math.floor(x / cell)}:${Math.floor(y / cell)}`;
    const g = groups.get(key);
    if (g) g.push(t);
    else groups.set(key, [t]);
  }
  return [...groups.values()];
}
