"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Refresh the server-rendered screen when the server says something changed. */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("update", () => router.refresh());
    return () => es.close();
  }, [router]);
  return null;
}
