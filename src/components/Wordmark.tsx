// Header logo: "rafeeq." on navy above "Al Dhafra" on bright teal, as one tile.
// Corners mirror in right-to-left pages (rounded-ss/se/es/ee are logical).
export default function Wordmark({ ar }: { ar: boolean }) {
  const top = ar ? "رفيق" : "rafeeq";
  const bottom = ar ? "الظفرة" : "Al Dhafra";
  return (
    <span className="inline-flex flex-col items-stretch text-center leading-none" aria-hidden="true">
      <span className="rounded-ss-[5px] rounded-se-[16px] bg-logo-navy px-3 pt-1 pb-0.5 text-lg font-bold tracking-[-0.02em] text-white lg:text-xl">
        {top}<span className="text-logo-teal">.</span>
      </span>
      <span className="rounded-es-[16px] rounded-ee-[5px] bg-logo-teal px-2 py-[3px] text-[11px] font-bold text-logo-navy lg:text-xs">
        {bottom}
      </span>
    </span>
  );
}
