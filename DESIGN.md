# Rafeeq design system

Rafeeq is a phone-first guide for visitors and families in Al Dhafra. People use it outdoors, in the sun, often in a language that is not their first. The look is plain and calm: white cards on light grey, Abu Dhabi teal for every action, a deep navy accent, one clear red for emergencies.

Owner's pick (4 Dec 2026): design 2 "Souq" with Noon/Keeta-style phone UX, recoloured in Abu Dhabi teal. No yellow. No gradients.

## Colours

All colours are CSS variables in `src/app/globals.css` (`:root`, with a dark set under `prefers-color-scheme: dark`). Tailwind names come from `@theme inline` (`bg-palm`, `text-ink-2`...). Never write a hex value or `bg-[#...]` in a component; add a variable first.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f5f5f7` | `#121110` | Page background |
| `--surface` | `#ffffff` | `#1c1a18` | Cards, inputs |
| `--surface-2` | `#e6f1f0` | `#1d2a2a` | Soft teal fill (shortcut tiles, hover) |
| `--ink` | `#262626` | `#f5f0ea` | Text |
| `--ink-2` | `#5b6b75` | `#b7ada2` | Secondary text and placeholders (AA on white) |
| `--line` | `#dfe6e8` | `#36302b` | Borders |
| `--palm` | `#00605f` | `#4fc1b6` | Primary: buttons, links, active tab |
| `--on-palm` | `#ffffff` | `#04211f` | Text on `--palm` |
| `--dune` / `--night` | `#003451` | `#9cc9e0` | Navy accent (provider call to action, notices) |
| `--danger` | `#c4271d` | `#ff8a80` | SOS and destructive actions only |
| `--ok` | `#2e7d4f` | `#7cc39c` | Success |
| `--whatsapp` | `#25d366` | same | WhatsApp phone check button only |
| map tokens | `--map-ink`, `--map-halo`, `--me-blue`, `--progress`, `--shadow` | same | Map labels, "near me" dot, loading bar, pin shadows |

## Logo

One identity for the header, the app icon and the browser tab (owner's pick 8 Dec 2026, unified-logo gallery #3). A navy `--logo-navy` tile with diagonal corners (small top-start and bottom-end, large top-end and bottom-start): «rafeeq» in sand `--logo-sand` (#f3e6cc) with a bright teal `--logo-teal` (#4fc1b6) dot, «Al Dhafra» in bright teal below, and the khoos (woven palm leaf) strip along the bottom (`public/khoos.svg`: sand, saffron #e0a526, teal #00605f). Arabic: «رفيق.» over «الظفرة». Font: Readex Pro bold. Header: `src/components/Wordmark.tsx`.

## Type

- Readex Pro for Arabic and Latin, Noto Nastaliq Urdu for Urdu (more line height).
- Page title `text-2xl font-bold`; card title `text-lg font-bold`; body `text-base`; hints `text-sm text-ink-2`; labels under shortcuts `text-xs font-semibold`.
- Minimum body size 16px on inputs (stops iOS zoom).

## Shape and spacing

- Spacing on Tailwind's 4px scale.
- Cards: `rounded-[20px]`, 1px `--line` border, white surface, no nested cards.
- Buttons and chips are pills (`rounded-full`); boxes and images are not.
- Touch targets at least 44px high (`min-h-11`).

## Icons

- One set only: `src/components/Icon.tsx`, 24px grid, 2px stroke, `currentColor`. Add a path there when a new icon is needed.
- No emoji as interface icons (buttons, notices, badges, status lines). Emoji stay only as content picked by people or data: a shop's own icon, product icons, emergency and help category pictograms, language flags.
- Two small coloured pictures (owner, 9 Dec 2026): `directions` is a blue UAE street sign (arrow ahead then right) on every Directions button; `mapTile` is a square with a little map in it, for Explore and the Map tab. Colours: `--sign-blue`, `--map-land`, `--map-water`, `--map-road`, `--map-pin`.
- Icons sit beside their text, not inside a coloured square tile, except the four round shortcuts on Home (owner's Noon-style pick).

## Layout

- Phone: sticky teal header with search, bottom tab bar.
- Desktop (`lg`): menu moves into the header, bottom bar hidden, content `max-w-5xl`.
- Right-to-left first: use logical properties (`ms-`, `ps-`, `inset-inline-*`) and `flip` on directional icons.

## Don'ts

No purple or blue gradients, no glow, no gradient text, no "New ✨" badges, no fade-up on scroll, no invented numbers, reviews or partner logos.

## App icon

Same design as the header logo (see Logo), drawn on the full tile: «رفيق.» over «الظفرة» in Readex Pro bold (SIL OFL 1.1, free for commercial use), khoos strip at the bottom. Letters are converted to outlines, so the icon needs no font. Files: `public/icon.svg` and `src/app/icon.svg` (rounded corners, same shape as on iPhone), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (square, same layout; words already sit inside the safe zone, Android picks the outline), `apple-touch-icon.png` (square; iOS rounds it), `favicon.ico` (16/32/48). Generator: `/mnt/project-files/rafeeq/icons/final/make-logo.py` (project files).
