import { isTopRated, roundStars, type RatingStats } from "@/lib/ratings";
import { Icon } from "./Icon";

/** "★ 4.8 (12)" plus a Top rated badge for people who earned it. */
export function RatingBadge({ stats, newLabel, topLabel, size = "sm" }: { stats: RatingStats; newLabel: string; topLabel: string; size?: "sm" | "lg" }) {
  const big = size === "lg";
  if (stats.count === 0) return <span className={`chip ${big ? "text-sm" : "text-xs"}`}>{newLabel}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid="rating">
      <span className={`inline-flex items-center gap-1 font-bold ${big ? "text-lg" : "text-sm"}`} dir="ltr">
        <span className="text-dune" aria-hidden="true">★</span> {roundStars(stats.avg).toFixed(1)}
        <span className="font-normal text-ink-2">({stats.count})</span>
      </span>
      {isTopRated(stats) && <span className="rounded-full bg-dune/15 px-2 py-0.5 text-xs font-bold text-dune"><Icon name="award" size={14} className="inline-block shrink-0 align-[-2px]" /> {topLabel}</span>}
    </span>
  );
}

export function StarsLine({ stars }: { stars: number }) {
  return (
    <span className="text-dune" aria-label={`${stars} / 5`} dir="ltr">
      {"★".repeat(stars)}<span className="text-line">{"★".repeat(5 - stars)}</span>
    </span>
  );
}
