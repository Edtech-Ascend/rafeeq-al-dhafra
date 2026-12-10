"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * A turning circle in the middle of the screen with a percentage, shown the moment a link is tapped
 * or a search is sent, until the new page shows, so people can see it is working and wait.
 * The page cannot know its real size in advance: the number climbs fast, then slows near 90 %.
 */
export function NavProgress({ label }: { label: string }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [pct, setPct] = useState(0); // 0 = hidden
  const tick = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const shown = useRef(""); // path + query of the page on screen
  const setBusy = (on: boolean) => {
    clearInterval(tick.current);
    if (on) {
      setPct(8);
      tick.current = setInterval(() => setPct((p) => (p >= 92 ? p : p + Math.max(1, Math.round((92 - p) * 0.08)))), 160);
    } else {
      setPct((p) => (p > 0 ? 100 : 0));
      tick.current = setTimeout(() => setPct(0), 350) as unknown as ReturnType<typeof setInterval>;
    }
  };

  // the new page has arrived
  useEffect(() => {
    shown.current = path + "?" + query;
    const id = setTimeout(() => setBusy(false), 0);
    return () => clearTimeout(id);
  }, [path, query]);

  useEffect(() => {
    let stop: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      setBusy(true);
      clearTimeout(stop);
      stop = setTimeout(() => setBusy(false), 15000); // never spin forever
    };
    const goesElsewhere = (url: URL) =>
      url.origin === location.origin && (url.pathname !== location.pathname || url.search !== location.search);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      if (goesElsewhere(new URL(a.href, location.href))) start();
    };
    // Any form: searches, language, orders, bookings, follows. Server actions may stay on the same page,
    // so the circle also stops as soon as the page content changes.
    let watch: MutationObserver | undefined;
    const onSubmit = (e: SubmitEvent) => {
      if (e.defaultPrevented) return;
      start();
      watch?.disconnect();
      const main = document.querySelector("main");
      if (main) {
        watch = new MutationObserver(() => { watch?.disconnect(); setBusy(false); });
        watch.observe(main, { childList: true, subtree: true, characterData: true });
      }
    };
    // A same-page link like #feedback also fires popstate: only spin when Back/Forward leaves this page.
    const onBack = () => {
      if (location.pathname + "?" + new URLSearchParams(location.search).toString() !== shown.current) start();
    };
    document.addEventListener("click", onClick, true); // capture: before Link cancels the default
    document.addEventListener("submit", onSubmit, true); // capture: before React takes over the form
    window.addEventListener("popstate", onBack);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("popstate", onBack);
      watch?.disconnect();
      clearTimeout(stop);
      clearInterval(tick.current);
    };
  }, []);

  if (pct === 0) return null;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="nav-progress" data-testid="nav-progress">
      <div className="nav-progress-box">
        <span className="nav-progress-ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="40" className="nav-progress-track" />
            <g className="nav-progress-spin"><circle cx="50" cy="50" r="40" pathLength={100} className="nav-progress-arc" /></g>
          </svg>
          <span className="nav-progress-pct">{pct}%</span>
        </span>
        <span className="nav-progress-word">{label}</span>
      </div>
    </div>
  );
}
