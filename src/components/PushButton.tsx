"use client";

import { useEffect, useState } from "react";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./Icon";

type State = "hidden" | "off" | "on" | "blocked" | "iphone" | "busy";

const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** One tap to get phone notifications (chat messages, help requests, orders). */
export function PushButton({ t, label }: { t: Messages["chat"]; label?: string }) {
  const [state, setState] = useState<State>("hidden");

  useEffect(() => {
    // Read what this browser can do and whether it is already subscribed.
    async function check(): Promise<State> {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const installed = matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return ios && !installed ? "iphone" : "hidden";
      if (Notification.permission === "denied") return "blocked";
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return "hidden";
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return "off";
      // Tell the server again, in case another account signed in on this phone.
      fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      return "on";
    }
    check().then(setState, () => setState("hidden"));
  }, []);

  async function turnOn() {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.ready;
      const { key } = await fetch("/api/push").then((r) => r.json());
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
      const ok = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      setState(ok.ok ? "on" : "off");
    } catch {
      setState("off");
    }
  }

  if (state === "hidden") return null;
  if (state === "on") return <p className="mb-3 text-sm font-semibold text-palm" role="status"><Icon name="bell" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.notifyDone}</p>;
  if (state === "blocked") return <p className="mb-3 text-sm text-ink-2"><Icon name="bellOff" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.notifyBlocked}</p>;
  if (state === "iphone") return <p className="card mb-3 p-3 text-sm text-ink-2"><Icon name="bell" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.notifyIphone}</p>;
  return (
    <button type="button" onClick={turnOn} disabled={state === "busy"} className="btn-quiet mb-3 w-full" data-testid="push-on">
      <Icon name="bell" size={18} className="inline-block shrink-0 align-[-4px]" /> {label ?? t.notifyOn}
    </button>
  );
}
