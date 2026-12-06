"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { km } from "@/lib/search";
import { openDirections } from "./DirectionsSheet";

export type Result = { key: string; name: string; sub: string; icon: string; lat: number; lng: number; href?: string; open?: boolean };

/** Search results; with "near me" they are sorted by distance from the visitor. */
export function SearchResults({ items, near, labels }: { items: Result[]; near: boolean; labels: { kmAway: string; directions: string; openNow: string } }) {
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    if (!near || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => setMe({ lat: p.coords.latitude, lng: p.coords.longitude }), () => undefined, { timeout: 8000 });
  }, [near]);
  const list = me ? items.map((r) => ({ ...r, d: km(me, r) })).sort((a, b) => a.d - b.d) : items.map((r) => ({ ...r, d: null as number | null }));
  return (
    <ul className="space-y-2" data-testid="search-results">
      {list.slice(0, 30).map((r) => {
        const body = (
          <>
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-2xl">{r.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold" dir="auto">{r.name}</span>
              <span className="block text-sm text-ink-2">
                {r.open && <span className="font-semibold text-palm">● {labels.openNow} · </span>}
                {r.sub}
                {r.d !== null && <> · {labels.kmAway.replace("{km}", r.d < 10 ? r.d.toFixed(1) : String(Math.round(r.d)))}</>}
              </span>
            </span>
          </>
        );
        return (
          <li key={r.key}>
            {r.href ? (
              <Link href={r.href} className="card flex min-h-16 items-center gap-3 p-3">{body}</Link>
            ) : (
              <button type="button" onClick={() => openDirections({ lat: r.lat, lng: r.lng, name: r.name })} className="card flex min-h-16 w-full items-center gap-3 p-3 text-start" aria-label={`${labels.directions}: ${r.name}`}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
