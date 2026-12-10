"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

// One shared count and one live connection for every badge on the page.
let count = 0;
let help = 0;
let es: EventSource | null = null;
let users = 0;
const subs = new Set<() => void>();

async function load() {
  try {
    const r = await fetch("/api/unread", { cache: "no-store" });
    const j = (r.ok ? await r.json() : {}) as { n?: number; help?: number };
    const n = Number(j.n) || 0;
    const h = Number(j.help) || 0;
    if (n !== count || h !== help) {
      count = n;
      help = h;
      subs.forEach((f) => f());
    }
  } catch {
    /* offline: keep the last number */
  }
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}

/**
 * Unread chat messages (n) and help news (new requests for a local, or an answer to a visitor's request)
 * for the signed-in person; updates live and when they move between pages.
 */
export function useUnread() {
  const path = usePathname();
  const n = useSyncExternalStore(subscribe, () => count, () => 0);
  const h = useSyncExternalStore(subscribe, () => help, () => 0);
  useEffect(() => {
    users++;
    if (!es) {
      es = new EventSource("/api/events");
      es.addEventListener("update", () => void load());
      es.onerror = () => {
        // Signed out (401) or server restart: stop, the next page load tries again.
        if (es?.readyState === EventSource.CLOSED) es = null;
      };
    }
    return () => {
      if (--users === 0) {
        es?.close();
        es = null;
      }
    };
  }, []);
  useEffect(() => {
    void load();
  }, [path]);
  return { chat: n, help: h };
}
