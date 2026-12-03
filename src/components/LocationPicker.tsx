"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState, useTransition } from "react";
import { resolveMapsLink } from "@/app/actions";
import { inUae, isShortMapsLink, parseLocation, type LatLng } from "@/lib/geo";
import type { Messages } from "@/lib/i18n";
import { MAP_CENTER } from "@/lib/config";
import { Icon } from "./Icon";

/**
 * Pick a spot: tap the map, drag the pin, use the phone's location,
 * or paste a Google Maps link. Writes hidden "lat"/"lng" inputs for forms.
 */
export function LocationPicker({ t, value, onChange, name = true }: { t: Messages; value: LatLng | null; onChange: (v: LatLng) => void; name?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Any new spot clears an old link/location error.
  useEffect(() => {
    onChangeRef.current = (v: LatLng) => { setMsg(null); onChange(v); };
  }, [onChange]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || mapRef.current) return;
      const map = L.map(el.current).setView(MAP_CENTER, 10);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      map.on("click", (e: import("leaflet").LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Keep the pin where the value is.
  useEffect(() => {
    (async () => {
      const map = mapRef.current;
      if (!map || !value) return;
      const L = await import("leaflet");
      if (!markerRef.current) {
        const icon = L.divIcon({ className: "", html: '<span class="place-pin"><span>📍</span></span>', iconSize: [40, 40], iconAnchor: [20, 38] });
        markerRef.current = L.marker([value.lat, value.lng], { icon, draggable: true, alt: t.loc.chosen }).addTo(map);
        markerRef.current.on("dragend", () => {
          const p = markerRef.current!.getLatLng();
          onChangeRef.current({ lat: p.lat, lng: p.lng });
        });
      } else {
        markerRef.current.setLatLng([value.lat, value.lng]);
      }
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 14));
    })();
  }, [value, t.loc.chosen]);

  const outside = value !== null && !inUae(value);

  function useMine() {
    if (!navigator.geolocation) return setMsg(t.place.pinFailed);
    navigator.geolocation.getCurrentPosition(
      (p) => onChangeRef.current({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setMsg(t.place.pinFailed),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function useLink() {
    const direct = parseLocation(link);
    if (direct) return onChangeRef.current(direct);
    if (!isShortMapsLink(link)) return setMsg(t.loc.badLink);
    start(async () => {
      const r = await resolveMapsLink(link);
      if (r) onChangeRef.current(r);
      else setMsg(t.loc.badLink);
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">{t.loc.tapHint}</p>
      <div ref={el} className="h-64 w-full overflow-hidden rounded-xl border border-line" data-testid="location-map" />
      <button type="button" onClick={useMine} className="btn-quiet w-full"><Icon name="pin" size={18} /> {t.loc.useMine}</button>
      <div>
        <label htmlFor="maps-link" className="label">{t.loc.paste}</label>
        <div className="flex gap-2">
          <input id="maps-link" value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" dir="ltr"
            placeholder="https://maps.app.goo.gl/…" className="field flex-1 text-start" />
          <button type="button" onClick={useLink} disabled={!link.trim() || pending} className="btn-quiet shrink-0 px-4">{t.loc.useLink}</button>
        </div>
        <p className="mt-1 text-xs text-ink-2">{t.loc.pasteHint}</p>
      </div>
      {value && (
        <p className="flex flex-wrap items-center gap-2 text-sm" role="status" data-testid="location-chosen">
          <span className="font-semibold text-palm">✓ {t.loc.chosen}</span>
          <span dir="ltr" className="text-ink-2">{value.lat.toFixed(5)}, {value.lng.toFixed(5)}</span>
          <a href={`https://www.google.com/maps?q=${value.lat},${value.lng}`} target="_blank" rel="noopener noreferrer" className="underline">{t.loc.check}</a>
        </p>
      )}
      {(outside || msg) && <p role="alert" className="text-sm font-semibold text-danger">{outside ? t.loc.outside : msg}</p>}
      {name && (
        <>
          <input type="hidden" name="lat" value={value?.lat ?? ""} />
          <input type="hidden" name="lng" value={value?.lng ?? ""} />
        </>
      )}
    </div>
  );
}
