"use client";

import { useUnread } from "./useUnread";

/** Red number on the Help tile: new requests for a local person, or an answer to a visitor's request. */
export function HelpBadge() {
  const { help } = useUnread();
  if (!help) return null;
  return (
    <span className="ms-auto grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-danger px-1.5 text-xs font-bold text-white" aria-label={`${help}`} data-testid="help-tile-badge">
      {help > 99 ? "99+" : help}
    </span>
  );
}
