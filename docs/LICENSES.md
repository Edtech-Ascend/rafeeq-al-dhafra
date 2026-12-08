# Licences of what this app uses

Checked 3 Dec 2026 with `license-checker-rseidelsohn --production`. Everything below is free to use, show, and sell inside a commercial product.

| What | Licence | Notes |
|---|---|---|
| Next.js, React, Tailwind CSS, better-sqlite3, qrcode, zod, server-only | MIT | Free for commercial use; keep the licence notice. |
| Leaflet (map) | BSD-2-Clause | Free for commercial use. |
| Anthropic SDK, TypeScript, Playwright | Apache-2.0 | Free for commercial use. |
| Other runtime packages | MIT / ISC / BSD / Unlicense | 77 packages, all permissive. |
| libvips (inside `sharp`, used by Next.js image tools) | LGPL-3.0 | Used as a separate library, not changed: allowed in commercial products. |
| caniuse-lite (browser data used at build time) | CC-BY-4.0 | Attribution only. |
| Readex Pro and Noto Nastaliq Urdu (fonts, via Google Fonts) | SIL Open Font License 1.1 | Free for commercial use. |
| Map data: OpenStreetMap | ODbL | Free, including commercial use, with the "© OpenStreetMap" credit shown on the map (done). |

## Services (not libraries)

| Service | Cost | Notes |
|---|---|---|
| OpenStreetMap tile server (`tile.openstreetmap.org`) | Free | Fine for the hackathon and the demo. Its usage policy does not allow heavy commercial traffic, so before a real launch switch to a free-tier tile provider or self-hosted tiles (one config line). |
| LibreTranslate (default translator, our own server) | Free | Open source (AGPL-3.0), run as a separate Docker service; the app only calls its web API, so our code stays under our own licence. Translation models come from Argos Translate (open models, free for commercial use). No account, no per-message cost. |
| Anthropic API (optional, better translation) | Paid per use | Pay-as-you-go, no licence fee; the app's own code and output stay ours. Translations are cached so each message is translated once per language. |
| Google Maps / Apple Maps | Free links only | The app only opens directions links; it does not embed Google's map or use a Google API key. |

The app's own code is written from scratch for the hackathon (from 1 Dec 2026). No ready-made app or template is used.
