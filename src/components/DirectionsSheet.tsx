"use client";

import { useEffect, useRef, useState } from "react";
import { directions, type TravelMode } from "@/lib/places";
import { Icon } from "./Icon";

type Target = { lat: number; lng: number; name: string };
const EVENT = "rafeeq:directions";

/** Ask the sheet to offer "Open with…" for a spot. Works from React and from plain map popups. */
export function openDirections(target: Target) {
  window.dispatchEvent(new CustomEvent<Target>(EVENT, { detail: target }));
}

type Labels = { openWith: string; byCar: string; onFoot: string; openGoogle: string; openApple: string; waze: string; otherApp: string; close: string };

/** One sheet for the whole app: pick Google Maps, Apple Maps, Waze or any map app, by car or on foot. */
export function DirectionsSheet({ labels }: { labels: Labels }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [mode, setMode] = useState<TravelMode>("driving");
  const [android, setAndroid] = useState(false);

  useEffect(() => {
    const on = (e: Event) => {
      setTarget((e as CustomEvent<Target>).detail);
      setAndroid(/Android/i.test(navigator.userAgent));
      ref.current?.showModal();
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);

  const links = target ? directions(target.lat, target.lng, mode) : null;
  const close = () => ref.current?.close();
  const app = (href: string, label: string, external = true) => (
    <a href={href} onClick={close} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="btn-quiet w-full justify-start">
      <Icon name="directions" size={20} /> {label}
    </a>
  );

  return (
    <dialog ref={ref} aria-labelledby="dir-title" data-testid="directions-sheet"
      className="m-0 mt-auto w-full max-w-none rounded-t-3xl bg-surface p-5 text-ink backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-3xl"
      onClick={(e) => { if (e.target === ref.current) close(); }}>
      {target && links && (
        <div className="space-y-3">
          <h2 id="dir-title" className="text-lg font-bold">{labels.openWith}</h2>
          <p className="truncate text-ink-2" dir="auto">{target.name}</p>
          <div className="grid grid-cols-2 gap-2" role="group">
            {(["driving", "walking"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={`chip min-h-11 justify-center ${mode === m ? "bg-palm! text-on-palm!" : ""}`}>
                {m === "driving" ? <><Icon name="car" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.byCar}</> : <><Icon name="walk" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.onFoot}</>}
              </button>
            ))}
          </div>
          {app(links.google, labels.openGoogle)}
          {app(links.apple, labels.openApple)}
          {mode === "driving" && app(links.waze, labels.waze)}
          {android && app(links.other, labels.otherApp, false)}
          <button type="button" onClick={close} className="btn-quiet w-full">{labels.close}</button>
        </div>
      )}
    </dialog>
  );
}

/** A "Directions" button for server pages. */
export function DirectionsButton({ lat, lng, name, label, className = "btn-quiet" }: Target & { label: string; className?: string }) {
  return (
    <button type="button" data-testid="directions" onClick={() => openDirections({ lat, lng, name })} className={className}>
      <Icon name="directions" size={20} /> {label}
    </button>
  );
}
