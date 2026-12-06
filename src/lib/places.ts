// Place kinds that sell things (can receive orders).
export const SELLING_KINDS = ["shop", "stall", "kitchen", "farm"] as const;

export type TravelMode = "driving" | "walking";

/** Links that open turn-by-turn directions in the visitor's own map app. Free, no API key. */
export function directions(lat: number, lng: number, mode: TravelMode = "driving") {
  const ll = `${lat},${lng}`;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=${mode}`,
    apple: `https://maps.apple.com/?daddr=${ll}&dirflg=${mode === "walking" ? "w" : "d"}`,
    waze: `https://waze.com/ul?ll=${ll}&navigate=yes`,
    // Android shows its "Open with" list of every map app on the phone.
    other: `geo:${ll}?q=${ll}`,
  };
}

/** Google Maps search near a point, e.g. "mosque" around the visitor. Free, no API key. */
export function googleSearchNear(query: string, lat: number, lng: number) {
  // Name the region too, or Google shows results from all over the UAE.
  return `https://www.google.com/maps/search/${encodeURIComponent(`${query} in Al Dhafra, Abu Dhabi`)}/@${lat},${lng},12z`;
}
