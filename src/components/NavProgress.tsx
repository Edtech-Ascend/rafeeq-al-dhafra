"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * A thin bar at the top that starts the moment a link is tapped or a search is sent,
 * and finishes when the new page shows, so the app never looks frozen.
 */
export function NavProgress() {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [busy, setBusy] = useState(false);

  // the new page has arrived
  useEffect(() => {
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
    const onSubmit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (!e.defaultPrevented && f.method.toLowerCase() === "get" && f.action) start();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("submit", onSubmit);
      clearTimeout(stop);
    };
  }, []);

  return <div aria-hidden="true" className={`nav-progress${busy ? " on" : ""}`} />;
}
