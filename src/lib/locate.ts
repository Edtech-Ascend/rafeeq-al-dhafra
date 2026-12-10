export type LatLng = { lat: number; lng: number };

/** Why a location request failed: the visitor (or phone) blocked it, the phone found no fix, or the browser has no geolocation. */
export type LocateFail = "denied" | "nofix" | "unsupported";

/** The message key to show for a failure, by phone type (iPhone and Android hide the setting in different places). */
export function failKey(why: LocateFail, ua: string, touch = 0): "offIos" | "offAndroid" | "offOther" | "noFix" {
  if (why !== "denied") return "noFix";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return "offIos";
  if (/Android/.test(ua)) return "offAndroid";
  return "offOther";
}

function once(geo: Geolocation, opts: PositionOptions): Promise<LatLng> {
  return new Promise((ok, fail) =>
    geo.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), fail, opts),
  );
}

/**
 * Ask for the visitor's position. GPS-only ("high accuracy") often times out indoors on iPhone,
 * so a timeout or "no fix" is retried once with Wi-Fi/cell location and a recent cached fix.
 * Must be called from a tap: iOS only shows the permission prompt for a user gesture.
 */
export async function locate(geo: Geolocation | undefined = typeof navigator === "undefined" ? undefined : navigator.geolocation): Promise<LatLng> {
  if (!geo) throw "unsupported" satisfies LocateFail;
  try {
    return await once(geo, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  } catch (e) {
    if ((e as GeolocationPositionError)?.code === 1) throw "denied" satisfies LocateFail;
  }
  try {
    return await once(geo, { enableHighAccuracy: false, timeout: 20000, maximumAge: 600000 });
  } catch (e) {
    throw ((e as GeolocationPositionError)?.code === 1 ? "denied" : "nofix") satisfies LocateFail;
  }
}

/** The message for a failed locate() on this device. */
export function failMessage(e: unknown, t: Record<"offIos" | "offAndroid" | "offOther" | "noFix", string>): string {
  const why: LocateFail = e === "denied" || e === "unsupported" ? e : "nofix";
  const nav = typeof navigator === "undefined" ? undefined : navigator;
  return t[failKey(why, nav?.userAgent ?? "", nav?.maxTouchPoints ?? 0)];
}
