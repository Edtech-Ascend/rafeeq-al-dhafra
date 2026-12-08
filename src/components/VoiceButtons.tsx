"use client";

import { useEffect, useRef, useState } from "react";
import { canListen, canSpeak, listen, speak } from "@/lib/speech";
import { Icon } from "./Icon";

/** Hold-free mic: tap to talk, tap again to stop. Shows nothing if the browser can't listen. */
export function MicButton({ lang, onText, onFinal, label, stopLabel, className = "" }: {
  lang: string; onText: (t: string) => void; onFinal: (t: string) => void; label: string; stopLabel: string; className?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  // Feature check after mount (the server can't know which browser this is).
  useEffect(() => {
    const id = requestAnimationFrame(() => setSupported(canListen()));
    return () => cancelAnimationFrame(id);
  }, []);
  if (!supported) return null;
  return (
    <button type="button" aria-pressed={on} aria-label={on ? stopLabel : label}
      className={`${on ? "bg-danger text-white animate-pulse" : "btn-quiet"} grid size-12 shrink-0 place-items-center rounded-xl px-0 text-xl ${className}`}
      onClick={() => {
        if (on) return stop.current?.();
        setOn(true);
        stop.current = listen(lang, onText, (t) => {
          setOn(false);
          stop.current = null;
          onFinal(t);
        });
      }}>
      <Icon name={on ? "stop" : "mic"} size={20} className="mx-auto" />
    </button>
  );
}

export function SpeakButton({ text, lang, label, className = "" }: { text: string; lang: string; label: string; className?: string }) {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setSupported(canSpeak()));
    return () => cancelAnimationFrame(id);
  }, []);
  if (!supported) return null;
  return (
    <button type="button" onClick={() => speak(text, lang)} aria-label={label} className={`min-h-8 min-w-8 rounded-full text-base hover:bg-ink/10 ${className}`}>
      <Icon name="speaker" size={18} className="mx-auto" />
    </button>
  );
}
