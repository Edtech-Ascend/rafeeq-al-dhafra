"use client";

import type * as Leaflet from "leaflet";

/**
 * Base map: OpenFreeMap vector tiles (free, no key, commercial use allowed, OpenStreetMap data).
 * Set NEXT_PUBLIC_MAP_STYLE to use another style or our own self-hosted tiles.
 * If the phone can't draw vector maps (no WebGL), fall back to OpenStreetMap's own tiles.
 */
const CREDITS =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

export const MAP_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Map labels in the visitor's language: their own, then English, then the local name. */
export function labelField(lang: string) {
  return ["coalesce", ["get", `name:${lang}`], ...(lang === "ar" ? [] : [["get", "name:en"], ["get", "name_en"], ["get", "name:latin"]]), ["get", "name"]];
}

export async function addBaseMap(L: typeof Leaflet, map: Leaflet.Map, lang = "en") {
  const alive = () => !!map.getPane("mapPane")?.isConnected; // the map may be removed while we load
  if (hasWebGL()) {
    try {
      await import("maplibre-gl/dist/maplibre-gl.css");
      const maplibre = await import("maplibre-gl");
      maplibre.setWorkerUrl("/vendor/maplibre-gl-worker.mjs"); // copied there by scripts/copy-map-worker.mjs
      const { maplibreGL } = await import("@maplibre/maplibre-gl-leaflet");
      if (!alive()) return;
      // Read the style once and adjust it before drawing: labels in the visitor's language,
      // and no country, emirate or sea border lines (the owner found them confusing).
      const style = await fetch(MAP_STYLE).then((r) => r.json());
      style.layers = (style.layers as { id: string; type: string; "source-layer"?: string; layout?: Record<string, unknown> }[])
        .filter((l) => l["source-layer"] !== "boundary" && !l.id.includes("boundary"))
        .map((l) =>
          l.type === "symbol" && l.layout?.["text-field"] && !l.id.includes("shield") && !l.id.includes("housenumber")
            ? { ...l, layout: { ...l.layout, "text-field": labelField(lang) } }
            : l,
        );
      if (!alive()) return;
      // One credit line (ours), not the style's copy as well.
      maplibreGL({ style, attributionControl: { customAttribution: CREDITS } }).addTo(map);
      return;
    } catch (err) {
      console.warn("vector map failed, using raster tiles", err);
    }
  }
  if (!alive()) return;
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}
