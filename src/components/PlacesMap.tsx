"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import { addBaseMap } from "@/lib/basemap";
import { googleSearchNear } from "@/lib/places";
import { GLYPH, glyphSvg, KIND_GLYPH, POI_GLYPH } from "@/lib/map-icons";
import { gridCluster, POI_CATS, POI_SEARCH, poiName, type Poi, type PoiCat } from "@/lib/pois";
import { openDirections } from "./DirectionsSheet";
import { Icon } from "./Icon";

export type MapPlace = { id: number; name: string; icon: string; lat: number; lng: number; kindLabel: string; kind?: string };

type Labels = {
  open: string; directions: string; nearMe: string; youAreHere: string; satellite: string; mapView: string; services: string; zoomIn: string; noServices: string; findInGoogle: string; findHint: string;
  poi: Record<PoiCat, string>;
};

const MIN_POI_ZOOM = 12;
const MAX_POI_PINS = 400;
/** Below this zoom, pins that sit close together join into one bubble with a count. */
const CLUSTER_UNTIL_ZOOM = 15;
const CLUSTER_CELL_PX = 56;
/** From this zoom our places show as full pins; below it, small dots and bubbles. */
const PLACE_PIN_ZOOM = 13;

// Markers in the Google Maps style: a small coloured circle with a white edge, and the
// name written next to it once the map is zoomed in far enough to have room.
const PLACE_COLOR = "#00605f";
const POI_COLOR: Record<PoiCat, string> = {
  mosque: "#0f9d58", toilets: "#5f6b7a", atm: "#188038", food: "#e8710a", fuel: "#1a73e8",
  health: "#d93025", heritage: "#8d6e63", shop: "#4285f4", police: "#3c4a8a",
};
const PLACE_LABEL_ZOOM = 12;
const POI_LABEL_ZOOM = 15;
let LRef: typeof Leaflet | null = null;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
function gmIcon(glyph: string, color: string, label: string, kind: "place-dot" | "poi-pin") {
  const html = `<span class="gm-pin ${kind}" style="--c:${color}" aria-hidden="true"><span class="gm-ico">${glyphSvg(glyph)}</span>${label ? `<span class="gm-label" dir="auto">${esc(label)}</span>` : ""}</span>`;
  return LRef!.divIcon({ className: "", html, iconSize: [24, 24], iconAnchor: [12, 12] });
}

function popupFor(title: string, sub: string, actions: HTMLElement[]) {
  const box = document.createElement("div");
  const t = document.createElement("strong");
  t.textContent = title;
  t.dir = "auto";
  const s = document.createElement("div");
  s.textContent = sub;
  box.append(t, s, ...actions);
  return box;
}

function dirButton(label: string, lat: number, lng: number, name: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "place-pop-link";
  b.textContent = label;
  b.onclick = () => openDirections({ lat, lng, name });
  return b;
}

/**
 * The main map: our people and places, plus everyday services from OpenStreetMap
 * (mosques, toilets, ATMs…) that visitors can switch on and off. Leaflet only runs in the browser.
 */
export function PlacesMap({ places, center, lang, labels, initialCats = [], autoNear = false, satellite: sat = null }: { places: MapPlace[]; center: [number, number]; lang: string; labels: Labels; initialCats?: PoiCat[]; autoNear?: boolean; satellite?: { url: string; attribution: string; big?: boolean } | null }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const poiLayer = useRef<Leaflet.LayerGroup | null>(null);
  const placeLayer = useRef<Leaflet.LayerGroup | null>(null);
  const meDot = useRef<Leaflet.Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const satLayer = useRef<Leaflet.TileLayer | null>(null);
  const [pois, setPois] = useState<Poi[] | null>(null);
  // No chip chosen: all services, only when zoomed in (keeps the map clean).
  // Chips chosen: only those services, at any zoom.
  const [on, setOn] = useState<Set<PoiCat>>(() => new Set(initialCats));
  const [view, setView] = useState({ zoom: 0, lat: center[0], lng: center[1] });

  // Create the map and our own pins.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      LRef = L;
      if (cancelled || !el.current) return;
      const map = L.map(el.current, { zoomControl: true, attributionControl: false }).setView(center, 11);
      // Map credits are required by the data licences; keep them behind a small "i" that opens on tap.
      const credits = L.control.attribution({ prefix: false, position: "bottomright" }).addTo(map);
      const box = credits.getContainer();
      if (box) {
        box.classList.add("map-credits");
        box.tabIndex = 0;
        box.setAttribute("role", "button");
        box.setAttribute("aria-label", "Map credits");
        box.addEventListener("click", () => box.classList.toggle("open"));
      }
      mapRef.current = map;
      addBaseMap(L, map, lang).catch(() => {});
      const bounds = places.map((p) => [p.lat, p.lng] as [number, number]);
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 13 });
      placeLayer.current = L.layerGroup().addTo(map);
      poiLayer.current = L.layerGroup().addTo(map);
      const track = () => {
        const c = map.getCenter();
        setView({ zoom: map.getZoom(), lat: c.lat, lng: c.lng });
      };
      map.on("moveend", track);
      track();
      setReady(true);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      poiLayer.current = null;
      placeLayer.current = null;
    };
  }, [places, center, labels.open, labels.directions]);

  // Satellite photos over the street map (source chosen on the server, see map/page.tsx).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !sat) return;
    if (!satellite) {
      satLayer.current?.remove();
      return;
    }
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled) return;
      // Own pane above the street map (which sits in tilePane) and below pins and popups.
      if (!map.getPane("satellite")) map.createPane("satellite").style.zIndex = "250";
      satLayer.current ??= L.tileLayer(sat!.url, { pane: "satellite", maxZoom: 19, tileSize: sat!.big ? 512 : 256, zoomOffset: sat!.big ? -1 : 0, attribution: sat!.attribution });
      satLayer.current.addTo(map);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, satellite, sat]);

  // Load everyday services once.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/pois?v=dhafra") // new address so phones drop the old all-UAE list
      .then((r) => (r.ok ? r.json() : { pois: [] }))
      .then((d: { pois: [string, PoiCat, string, string, string, number, number][] }) => {
        if (!cancelled) setPois(d.pois.map(([id, cat, name, nameAr, nameEn, lat, lng]) => ({ id, cat, name, nameAr, nameEn, lat, lng })));
      })
      .catch(() => !cancelled && setPois([]));
    return () => {
      cancelled = true;
    };
  }, []);

  // Draw our own places like Google Maps does: small dots when zoomed out, close ones joined
  // into one bubble, a full pin only when zoomed in. When a service is chosen, they hide so it stands out.
  useEffect(() => {
    const map = mapRef.current;
    const layer = placeLayer.current;
    if (!ready || !map || !layer) return;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled) return;
      layer.clearLayers();
      if (on.size > 0) return; // a service is chosen: show only that service
      const close = view.zoom >= PLACE_PIN_ZOOM;
      const groups = close ? places.map((p) => [p]) : gridCluster(places, (p) => map.project([p.lat, p.lng], view.zoom), CLUSTER_CELL_PX);
      for (const g of groups) {
        if (g.length > 1) {
          const b = L.latLngBounds(g.map((p) => [p.lat, p.lng] as [number, number]));
          const icon = L.divIcon({ className: "", html: `<span class="place-cluster" aria-hidden="true">${g.length}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] });
          L.marker(b.getCenter(), { icon, title: g.map((p) => p.name).join(", "), alt: String(g.length), keyboard: false, zIndexOffset: 0 })
            .on("click", () => map.fitBounds(b, { padding: [40, 40], maxZoom: PLACE_PIN_ZOOM }))
            .addTo(layer);
          continue;
        }
        const p = g[0];
        const icon = gmIcon(KIND_GLYPH[p.kind ?? ""], PLACE_COLOR, view.zoom >= PLACE_LABEL_ZOOM ? p.name : "", "place-dot");
        const link = document.createElement("a");
        link.href = `/places/${p.id}`;
        link.textContent = labels.open;
        link.className = "place-pop-link";
        L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name, zIndexOffset: 0 })
          .bindPopup(popupFor(p.name, p.kindLabel, [link, dirButton(labels.directions, p.lat, p.lng, p.name)]))
          .addTo(layer);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, places, on, view, labels.open, labels.directions]);

  // Draw the services that are switched on and inside the view.
  useEffect(() => {
    const map = mapRef.current;
    const layer = poiLayer.current;
    if (!ready || !map || !layer || !pois) return;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled) return;
      layer.clearLayers();
      const picked = on.size > 0;
      if (!picked && view.zoom < MIN_POI_ZOOM) return;
      const box = map.getBounds().pad(0.2);
      const shown = pois.filter((p) => (!picked || on.has(p.cat)) && box.contains([p.lat, p.lng]));
      const groups = view.zoom < CLUSTER_UNTIL_ZOOM
        ? gridCluster(shown, (p) => map.project([p.lat, p.lng], view.zoom), CLUSTER_CELL_PX)
        : shown.map((p) => [p]);
      let n = 0;
      for (const g of groups) {
        if (++n > MAX_POI_PINS) break;
        if (g.length > 1) {
          const b = L.latLngBounds(g.map((p) => [p.lat, p.lng] as [number, number]));
          const cats = new Set(g.map((p) => p.cat));
          const face = cats.size === 1 ? glyphSvg(POI_GLYPH[g[0].cat]) : "";
          const icon = L.divIcon({ className: "", html: `<span class="poi-cluster" aria-hidden="true">${face}<b>${g.length}</b></span>`, iconSize: [40, 40], iconAnchor: [20, 20] });
          L.marker(b.getCenter(), { icon, title: String(g.length), alt: String(g.length), keyboard: false, zIndexOffset: 1000 })
            .on("click", () => map.fitBounds(b, { padding: [40, 40], maxZoom: CLUSTER_UNTIL_ZOOM }))
            .addTo(layer);
          continue;
        }
        const p = g[0];
        const kind = labels.poi[p.cat];
        const title = poiName(p, lang) || kind;
        const icon = gmIcon(POI_GLYPH[p.cat], POI_COLOR[p.cat], view.zoom >= POI_LABEL_ZOOM ? title : "", "poi-pin");
        L.marker([p.lat, p.lng], { icon, title, alt: title, keyboard: false, zIndexOffset: 1000 })
          .bindPopup(popupFor(title, kind, [dirButton(labels.directions, p.lat, p.lng, title)]))
          .addTo(layer);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, pois, on, view, lang, labels.poi, labels.directions]);

  // Choosing a chip shows that service everywhere and moves the map to fit it.
  function toggle(c: PoiCat) {
    const next = new Set(on);
    if (next.has(c)) next.delete(c);
    else next.add(c);
    setOn(next);
    const map = mapRef.current;
    if (!map || !pois || !next.has(c)) return;
    const pts = pois.filter((p) => p.cat === c).map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length === 1) map.setView(pts[0], Math.max(map.getZoom(), 14));
    else if (pts.length > 1) map.fitBounds(pts, { padding: [24, 24], maxZoom: 14 });
  }

  const hint = pois && pois.length === 0 ? labels.noServices : on.size === 0 && view.zoom < MIN_POI_ZOOM ? labels.zoomIn : null;

  // Jump to the visitor's own spot (or zoom in where they are looking) so nearby services show.
  function nearMe() {
    const map = mapRef.current;
    if (!map) return;
    // Leaflet drops a setView asked for while a zoom animation runs (e.g. right after a chip moved the map), so wait for it.
    const go = (center: Leaflet.LatLngExpression, zoom: number) => {
      if ((map as unknown as { _animatingZoom?: boolean })._animatingZoom) map.once("zoomend", () => map.setView(center, zoom));
      else map.setView(center, zoom);
    };
    const fallback = () => go(map.getCenter(), Math.max(map.getZoom(), MIN_POI_ZOOM + 1));
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(async (p) => {
      const here: [number, number] = [p.coords.latitude, p.coords.longitude];
      const L = await import("leaflet");
      meDot.current?.remove();
      meDot.current = L.marker(here, {
        icon: L.divIcon({ className: "", html: '<span class="me-dot" aria-hidden="true"></span>', iconSize: [20, 20], iconAnchor: [10, 10] }),
        title: labels.youAreHere, alt: labels.youAreHere, keyboard: false, zIndexOffset: 2000,
      }).addTo(map);
      go(here, 15);
    }, fallback, { timeout: 8000 });
  }

  // Coming from a search: go to the visitor ("near me"), or show where the services searched for are.
  const searched = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (searched.current || !ready || !map || (!autoNear && (!pois || initialCats.length === 0))) return;
    searched.current = true;
    if (autoNear) {
      nearMe();
      return;
    }
    const pts = pois!.filter((p) => initialCats.includes(p.cat)).map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length) map.fitBounds(pts, { padding: [24, 24], maxZoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, pois]);

  return (
    <div className="space-y-3">
      <div>
        <h2 className="mb-2 text-sm font-semibold text-ink-2">{labels.services}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label={labels.services} data-testid="poi-filters">
          {POI_CATS.map((c) => (
            <button key={c} type="button" aria-pressed={on.has(c)} onClick={() => toggle(c)}
              className={`chip min-h-9 shrink-0 px-3 ${on.has(c) ? "bg-palm! text-on-palm!" : ""}`}>
              <svg aria-hidden="true" viewBox="0 -960 960 960" width="16" height="16" fill="currentColor" className="me-1 inline-block align-[-3px]"><path d={GLYPH[POI_GLYPH[c]]} /></svg> {labels.poi[c]}
            </button>
          ))}
        </div>
      </div>
      <div ref={el} className="h-[52dvh] min-h-72 w-full overflow-hidden rounded-2xl border border-line" data-testid="map" />
      <div className="flex items-center gap-3">
        <button type="button" onClick={nearMe} disabled={!ready} className="btn-quiet min-h-11 shrink-0 px-4"><Icon name="locate" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.nearMe}</button>
        {sat && (
          <button type="button" onClick={() => setSatellite(!satellite)} disabled={!ready} aria-pressed={satellite} className="btn-quiet min-h-11 shrink-0 px-4" data-testid="satellite">
            {satellite ? <><Icon name="mapTile" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.mapView}</> : <><Icon name="layers" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.satellite}</>}
          </button>
        )}
        {hint && <p className="text-sm text-ink-2" role="status">{hint}</p>}
      </div>
      <details className="card p-3">
        <summary className="cursor-pointer font-semibold">{labels.findInGoogle}</summary>
        <p className="mt-1 text-xs text-ink-2">{labels.findHint}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {POI_CATS.map((c) => (
            <a key={c} href={googleSearchNear(POI_SEARCH[c], view.lat, view.lng)} target="_blank" rel="noopener noreferrer" className="chip min-h-9 px-3">
              <svg aria-hidden="true" viewBox="0 -960 960 960" width="16" height="16" fill="currentColor" className="me-1 inline-block align-[-3px]"><path d={GLYPH[POI_GLYPH[c]]} /></svg> {labels.poi[c]}
            </a>
          ))}
        </div>
      </details>
    </div>
  );
}
