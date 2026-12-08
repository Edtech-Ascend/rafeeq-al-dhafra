// Shown while the next page loads. The turning circle with the percentage (NavProgress) sits on top,
// so this only keeps the space instead of flashing grey blocks.
export default function Loading() {
  return <div className="min-h-[60vh]" aria-busy="true" />;
}
