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
  return ["coalesce", ["get", `name:${lang}`], ...(lang === "ar" ? [] : [["get", "name:en"], ["get", "name:latin"]]), ["get", "name"]];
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
      const layer = maplibreGL({ style: MAP_STYLE, attributionControl: { customAttribution: CREDITS } }) // one credit line, not two.addTo(map);
      const gl = layer.getMaplibreMap();
      let done = false;
      gl.on("styledata", () => {
        const layers = gl.getStyle()?.layers ?? [];
        if (done || layers.length === 0) return;
        done = true; // setting a label fires "styledata" again
        for (const l of layers) {
          // No country, emirate or sea border lines: the owner found them confusing.
          if (l.id.includes("boundary") || ("source-layer" in l && l["source-layer"] === "boundary")) {
            gl.setLayoutProperty(l.id, "visibility", "none");
            continue;
          }
          if (l.type === "symbol" && l.layout?.["text-field"] && !l.id.includes("shield") && !l.id.includes("housenumber")) {
            try { gl.setLayoutProperty(l.id, "text-field", labelField(lang) as never, { validate: false }); } catch { /* keep the style's own label */ }
          }
        }
      });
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
