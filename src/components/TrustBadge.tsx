import { fmt, type Messages } from "@/lib/i18n";
import type { TrustInfo } from "@/lib/server/trust";

const STYLE = { new: "bg-dune/15 text-dune", verified: "bg-palm/15 text-palm", trusted: "bg-palm text-on-palm" } as const;

/** What a provider sees about a visitor before accepting: level, finished jobs, no-shows. */
export function TrustBadge({ t, info, hideLevel }: { t: Messages; info: TrustInfo; hideLevel?: boolean }) {
  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs" data-testid="trust">
      {!hideLevel && <span className={`rounded-full px-2 py-0.5 font-bold ${STYLE[info.level]}`}>
        {info.level !== "new" && "✓ "}{t.trust[`level_${info.level}`]}
      </span>}
      <span className={info.noShows > 0 ? "font-semibold text-danger" : "text-ink-2"}>
        {fmt(t.trust.visitorInfo, { done: info.done, noShows: info.noShows })}
      </span>
    </p>
  );
}
