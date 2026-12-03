"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export type MapPlace = { id: number; name: string; icon: string; lat: number; lng: number; kindLabel: string };

/** OpenStreetMap with one marker per place. Leaflet only runs in the browser. */
export function PlacesMap({ places, center, openLabel }: { places: MapPlace[]; center: [number, number]; openLabel: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current) return;
      map = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(center, 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      const bounds: [number, number][] = [];
      for (const p of places) {
        const icon = L.divIcon({
          className: "",
          html: `<span class="place-pin" aria-hidden="true"><span>${p.icon}</span></span>`,
          iconSize: [40, 40],
          iconAnchor: [20, 38],
        });
        const popup = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = p.name;
        const kind = document.createElement("div");
        kind.textContent = p.kindLabel;
        const link = document.createElement("a");
        link.href = `/places/${p.id}`;
        link.textContent = openLabel;
        link.className = "place-pop-link";
        popup.append(title, kind, link);
        L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name }).addTo(map).bindPopup(popup);
        bounds.push([p.lat, p.lng]);
      }
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 13 });
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [places, center, openLabel]);

  return <div ref={el} className="h-[52dvh] min-h-72 w-full overflow-hidden rounded-2xl border border-line" data-testid="map" />;
}
