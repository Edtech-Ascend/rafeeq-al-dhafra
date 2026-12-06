// Shown at once when a place is tapped, while the page loads.
export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="h-6 w-20 rounded bg-surface-2" />
      <div className="flex items-start gap-4">
        <div className="size-16 rounded-2xl bg-surface-2" />
        <div className="flex-1 space-y-2">
          <div className="h-6 w-2/3 rounded bg-surface-2" />
          <div className="h-4 w-1/3 rounded bg-surface-2" />
        </div>
      </div>
      <div className="h-12 rounded-xl bg-surface-2" />
      <div className="h-32 rounded-xl bg-surface-2" />
    </div>
  );
}
