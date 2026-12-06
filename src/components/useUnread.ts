"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

// One shared count and one live connection for every badge on the page.
let count = 0;
let es: EventSource | null = null;
let users = 0;
const subs = new Set<() => void>();

async function load() {
  try {
    const r = await fetch("/api/unread", { cache: "no-store" });
    const n = r.ok ? Number(((await r.json()) as { n: number }).n) || 0 : 0;
    if (n !== count) {
      count = n;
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

/** Unread chat messages for the signed-in person; updates live and when they move between pages. */
export function useUnread() {
  const path = usePathname();
  const n = useSyncExternalStore(subscribe, () => count, () => 0);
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
  return n;
}
