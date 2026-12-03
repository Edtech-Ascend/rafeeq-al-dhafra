import { ensurePois, listPois } from "@/lib/server/pois";

export const dynamic = "force-dynamic";

/** Everyday places from OpenStreetMap, as compact rows: [id, cat, name, nameAr, nameEn, lat, lng]. */
export async function GET() {
  const refresh = ensurePois();
  // First time ever: wait a little for the download, but never hang the map.
  if (refresh && listPois().length === 0) await Promise.race([refresh, new Promise((r) => setTimeout(r, 10_000))]);
  const rows = listPois().map((p) => [p.id, p.cat, p.name, p.nameAr, p.nameEn, +p.lat.toFixed(6), +p.lng.toFixed(6)]);
  return Response.json({ pois: rows }, { headers: { "Cache-Control": rows.length ? "public, max-age=3600" : "no-store" } });
}
