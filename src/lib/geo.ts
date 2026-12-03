// Reading a map position from what people paste: Google Maps links or "lat, lng".

export type LatLng = { lat: number; lng: number };

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

/** Find coordinates in a Google Maps / Apple Maps link or in plain "lat, lng" text. */
export function parseLocation(input: string): LatLng | null {
  const text = decodeURIComponent(input.trim().replace(/\+/g, " "));
  // Place pin inside the link data: !3d<lat>!4d<lng> (most precise, check first)
  let m = text.match(new RegExp(`!3d${NUM}!4d${NUM}`));
  if (m) return valid(+m[1], +m[2]);
  // Query parameters: q=, query=, ll=, destination=, daddr=, center=
  m = text.match(new RegExp(`[?&](?:q|query|ll|destination|daddr|center|sll)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`));
  if (m) return valid(+m[1], +m[2]);
  // Map view: /@<lat>,<lng>,<zoom>z
  m = text.match(new RegExp(`@${NUM},${NUM}`));
  if (m) return valid(+m[1], +m[2]);
  // Plain text "23.1386, 53.7872"
  m = text.match(new RegExp(`^${NUM}\\s*[, ]\\s*${NUM}$`));
  if (m) return valid(+m[1], +m[2]);
  return null;
}

/** Short share links that must be opened to see the coordinates. */
export function isShortMapsLink(input: string): boolean {
  try {
    const u = new URL(input.trim());
    return u.protocol === "https:" && (u.hostname === "maps.app.goo.gl" || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps")));
  } catch {
    return false;
  }
}

/** Rough box around the UAE, to catch swapped or wrong coordinates. */
export function inUae({ lat, lng }: LatLng): boolean {
  return lat >= 22.4 && lat <= 26.5 && lng >= 51.0 && lng <= 56.6;
}
