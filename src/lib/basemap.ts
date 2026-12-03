"use client";

import type * as Leaflet from "leaflet";

/**
 * Base map: OpenFreeMap vector tiles (free, no key, commercial use allowed, OpenStreetMap data).
 * Set NEXT_PUBLIC_MAP_STYLE to use another style or our own self-hosted tiles.
 * If the phone can't draw vector maps (no WebGL), fall back to OpenStreetMap's own tiles.
 */
export const MAP_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> ' +
  '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export async function addBaseMap(L: typeof Leaflet, map: Leaflet.Map) {
  const alive = () => !!map.getPane("mapPane")?.isConnected; // the map may be removed while we load
  if (hasWebGL()) {
    try {
      await import("maplibre-gl/dist/maplibre-gl.css");
      const maplibre = await import("maplibre-gl");
      maplibre.setWorkerUrl("/vendor/maplibre-gl-worker.mjs"); // copied there by scripts/copy-map-worker.mjs
      const { maplibreGL } = await import("@maplibre/maplibre-gl-leaflet");
      if (!alive()) return;
      maplibreGL({ style: MAP_STYLE }).addTo(map);
      map.attributionControl?.addAttribution(ATTRIBUTION);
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
