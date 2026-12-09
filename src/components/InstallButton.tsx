"use client";

import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome and Edge can fire this before React is ready, so catch it as soon as this file loads.
let saved: Prompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as Prompt;
    window.dispatchEvent(new Event("rafeeq-installable"));
  });
}

/** Install Rafeeq on this phone, tablet or laptop. One tap where the browser allows it, short steps elsewhere. */
export function InstallButton({ t }: { t: Messages["install"] }) {
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios" | "other">("hidden");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (installed) return;
    // iPadOS reports itself as a Mac; touch tells them apart.
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const update = () => setMode(saved ? "prompt" : ios ? "ios" : "other");
    const done = () => setMode("hidden");
    update();
    window.addEventListener("rafeeq-installable", update);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("rafeeq-installable", update);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  async function install() {
    if (mode !== "prompt" || !saved) return setOpen((o) => !o);
    const p = saved;
    saved = null;
    await p.prompt();
    const { outcome } = await p.userChoice;
    setMode(outcome === "accepted" ? "hidden" : "other");
  }

  if (mode === "hidden") return null;
  return (
    <div className="lg:col-span-2">
      <button type="button" onClick={install} aria-expanded={mode === "prompt" ? undefined : open} className="btn-quiet w-full" data-testid="install-app">
        {t.button}
      </button>
      {open && mode !== "prompt" && (
        <p className="card mt-2 p-3 text-sm text-ink-2" role="status">{mode === "ios" ? t.iosSteps : t.otherSteps}</p>
      )}
    </div>
  );
}
