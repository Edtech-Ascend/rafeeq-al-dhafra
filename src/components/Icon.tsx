// Small stroke icon set drawn for this app (24px grid, 2px stroke).
const PATHS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  chat: "M4 5h16v11H9l-5 4z",
  bag: "M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 0 1 6 0v2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  back: "M15 5l-7 7 7 7",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  send: "M4 12l16-8-6 16-2-7z",
  check: "M5 12l5 5 9-10",
  guide: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  shop: "M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6",
  sos: "M12 3l9 16H3zM12 10v4M12 17v.01",
  arrow: "M5 12h14M13 6l6 6-6 6",
  print: "M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
  bellOff: "M6 16V11a6 6 0 0 1 9-5.2M18 11v5l2 2H4l2-2M10 21h4M3 3l18 18",
  mic: "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5 11a7 7 0 0 0 14 0M12 18v3",
  stop: "M7 7h10v10H7z",
  speaker: "M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11",
  talk: "M3 4h11v7H7l-4 3zM10 14h7l4 3V8h-4",
  car: "M5 16h14v-4l-2-5H7l-2 5zM5 16v3h3v-3M16 16v3h3v-3M5 12h14",
  walk: "M13 4.5a1.5 1.5 0 1 0 0-.01M11 8l-3 4 3 1 1 4 1 4M11 8l3 2 3 1M10 13l-2 8",
  locate: "M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  award: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  alert: "M12 3l9 16H3zM12 10v4M12 17v.01",
  ban: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8",
  id: "M3 6h18v12H3zM8 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 16a3 3 0 0 1 6 0M14 10h4M14 14h3",
} as const;

/** Two small coloured pictures that read faster than a line icon (owner, 9 Dec 2026). */
const PICTURES = {
  // UAE street sign: blue plate, white border, arrow ahead then right.
  directions: (
    <>
      <rect x="1.5" y="1.5" width="21" height="21" rx="4" fill="var(--sign-blue)" />
      <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" fill="none" stroke="#fff" strokeWidth="1.2" />
      <path d="M9 18v-6a2 2 0 0 1 2-2h5M13.5 7.5L16 10l-2.5 2.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // A square with a little map in it: land, water, a road and a pin.
  mapTile: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="4" fill="var(--map-land)" />
      <path d="M2 15c3-1 5 1 8 0s3-4 6-4 4 1 6 0v7a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" fill="var(--map-water)" />
      <path d="M5 6c4 2 6 6 14 7" fill="none" stroke="var(--map-road)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M15 11s-3-2.6-3-5a3 3 0 0 1 6 0c0 2.4-3 5-3 5z" fill="var(--map-pin)" />
      <circle cx="15" cy="6" r="1.1" fill="#fff" />
      <rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="currentColor" strokeOpacity=".35" strokeWidth="1" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS | keyof typeof PICTURES;

export function Icon({ name, size = 24, className = "", flip = false, fill = false }: { name: IconName; size?: number; className?: string; flip?: boolean; fill?: boolean }) {
  if (name in PICTURES)
    return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>{PICTURES[name as keyof typeof PICTURES]}</svg>;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${flip ? "rtl:-scale-x-100" : ""} ${className}`}
    >
      <path d={PATHS[name as keyof typeof PATHS]} />
    </svg>
  );
}
