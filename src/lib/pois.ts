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

/**
 * The official Al Dhafra Region (mainland and the bigger islands such as Dalma and Sir Bani Yas),
 * as (lat, lng) rings. Simplified from the Who's On First record "Al Dhafra" (county, id 1376826403,
 * CC BY 4.0, https://whosonfirst.org). Places up to about 3 km outside the line still count.
 */
export const AL_DHAFRA_AREA: readonly (readonly (readonly [number, number])[])[] = [
  [[23.415, 54.806], [22.706, 54.534], [22.939, 52.581], [24.127, 51.591], [24.253, 51.591], [24.281, 51.605], [24.364, 51.584], [24.38, 51.602], [24.315, 51.639], [24.205, 51.633], [24.235, 51.67], [24.275, 51.671], [24.209, 51.705], [24.22, 51.722], [24.252, 51.717], [24.292, 51.742], [24.274, 51.775], [24.227, 51.783], [24.153, 51.767], [24.083, 51.789], [24.034, 51.785], [23.991, 51.828], [23.977, 51.914], [24.004, 51.949], [23.983, 51.991], [23.984, 52.016], [23.996, 52.018], [23.961, 52.051], [23.953, 52.09], [23.972, 52.097], [23.962, 52.15], [23.984, 52.284], [23.997, 52.312], [24.013, 52.32], [24.068, 52.445], [24.083, 52.458], [24.1, 52.452], [24.103, 52.497], [24.133, 52.558], [24.178, 52.555], [24.197, 52.59], [24.217, 52.594], [24.199, 52.595], [24.195, 52.633], [24.17, 52.639], [24.148, 52.667], [24.143, 52.73], [24.155, 52.735], [24.127, 52.77], [24.147, 52.826], [24.132, 52.873], [24.147, 52.917], [24.134, 52.937], [24.157, 52.977], [24.149, 52.99], [24.162, 53.008], [24.162, 53.1], [24.175, 53.133], [24.16, 53.192], [24.103, 53.242], [24.101, 53.258], [24.148, 53.244], [24.152, 53.279], [24.108, 53.343], [24.132, 53.45], [24.11, 53.471], [24.096, 53.537], [24.053, 53.58], [24.059, 53.667], [23.99, 53.679], [23.984, 53.723], [23.996, 53.833], [24.051, 54.058], [23.659, 54.175], [23.663, 54.255], [23.586, 54.446], [23.439, 54.66], [23.417, 54.72]],
  [[24.136, 53.912], [24.124, 53.912], [24.15, 53.852], [24.158, 53.865], [24.18, 53.844], [24.177, 53.835], [24.134, 53.831], [24.117, 53.78], [24.126, 53.732], [24.157, 53.682], [24.145, 53.641], [24.17, 53.625], [24.219, 53.708], [24.237, 53.732], [24.229, 53.773], [24.249, 53.814], [24.206, 53.802], [24.272, 53.847], [24.263, 53.876], [24.248, 53.86], [24.258, 53.853], [24.223, 53.873], [24.208, 53.939], [24.182, 53.971], [24.14, 53.958], [24.127, 53.932]],
  [[24.283, 53.272], [24.266, 53.267], [24.265, 53.246], [24.279, 53.226], [24.296, 53.226], [24.306, 53.293], [24.311, 53.342], [24.3, 53.348], [24.282, 53.329], [24.257, 53.333], [24.278, 53.313]],
  [[24.251, 52.604], [24.251, 52.586], [24.299, 52.552], [24.348, 52.558], [24.366, 52.578], [24.372, 52.628], [24.337, 52.65], [24.311, 52.651]],
  [[24.501, 52.28], [24.515, 52.275], [24.549, 52.302], [24.537, 52.322], [24.504, 52.331], [24.465, 52.31], [24.481, 52.308]],
];

const MARGIN_DEG = 0.03; // about 3 km

function inRing(lat: number, lng: number, ring: readonly (readonly [number, number])[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function nearRing(lat: number, lng: number, ring: readonly (readonly [number, number])[]) {
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ay, ax] = ring[j];
    const [by, bx] = ring[i];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((lng - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(lng - (ax + t * dx), lat - (ay + t * dy)) < MARGIN_DEG) return true;
  }
  return false;
}

/** True when the point is in Al Dhafra Region or just next to it. */
export function inAlDhafra(lat: number, lng: number) {
  return AL_DHAFRA_AREA.some((r) => inRing(lat, lng, r) || nearRing(lat, lng, r));
}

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
    if (!cat || typeof lat !== "number" || typeof lng !== "number" || !inAlDhafra(lat, lng)) continue;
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
