// Header logo, same identity as the app icon: «rafeeq.» in sand on a navy tile, «Al Dhafra» in bright teal,
// and the khoos (woven palm leaf) strip along the bottom. Corners mirror in right-to-left pages (logical radii).
export default function Wordmark({ ar }: { ar: boolean }) {
  const top = ar ? "رفيق" : "rafeeq";
  const bottom = ar ? "الظفرة" : "Al Dhafra";
  return (
    <span className="inline-flex flex-col items-stretch overflow-hidden rounded-ss-[5px] rounded-se-[16px] rounded-es-[16px] rounded-ee-[5px] bg-logo-navy text-center leading-none" aria-hidden="true">
      <span className="px-3 pt-1 text-lg font-bold tracking-[-0.02em] text-logo-sand lg:text-xl">
        {top}<span className="text-logo-teal">.</span>
      </span>
      <span className="px-2 pt-0.5 pb-1 text-[11px] font-bold text-logo-teal lg:text-xs">{bottom}</span>
      <span className="block h-1.5 bg-[url(/khoos.svg)] bg-[length:24px_100%] bg-repeat-x" />
    </span>
  );
}
