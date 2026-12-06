// Shown at once on every page change, while the next page loads.
export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="h-7 w-1/2 rounded bg-surface-2" />
      <div className="h-4 w-1/3 rounded bg-surface-2" />
      <div className="h-24 rounded-xl bg-surface-2" />
      <div className="h-24 rounded-xl bg-surface-2" />
      <div className="h-24 rounded-xl bg-surface-2" />
    </div>
  );
}
