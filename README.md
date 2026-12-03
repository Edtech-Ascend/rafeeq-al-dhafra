# Rafeeq Al Dhafra · رفيق الظفرة

A phone-first web app that connects **visitors** to Al Dhafra with the **local people** who can host them: family producers, home kitchens, craftswomen, young guides and experience hosts. Every chat is translated live, payment is cash directly to the local person, and every family stall gets a QR code so visitors can order again after they go home.

Built for the **Tatweer Hackathon, Edition 2 (Al Dhafra), Track 2: Community — "From visitors to opportunity"**. Team leader: Mohamed Hassan Abdelgadir. Team member: Hossam Ibrahim Saber Aly.

## The problem

Hundreds of thousands of people visit Al Dhafra every year, most of them for Liwa Festival. Many do not speak Arabic, and most cannot find the families and young people who could host them or sell to them. Visitors buy from whatever stall they pass, and when the festival ends the connection ends too.

## Who gains, and what they gain

| Who | What they gain |
|---|---|
| Family producers, home kitchens, craftswomen | A shop page, a printable QR for their stall, orders from visitors they could not talk to before, and repeat orders after the festival. |
| Young people of Al Dhafra | Paid work as guides, photographers, delivery riders and hosts (guide requests arrive by 15 Dec). |
| Visitors | One place to find local people and places on a map, talk in their own language, and pay cash with no surprises. |

The app never handles money: every price says "pay cash to the provider". This keeps the project free of payment licensing and fees.

## What works now (Check-in 2 scope)

- Language picker with 15 languages (Arabic, English, Hindi, Urdu, Bengali, Malayalam, Tamil, Tagalog, Persian, Russian, Chinese, French, German, Spanish, Turkish). Full right-to-left layout for Arabic, Urdu and Persian.
- Sign-up with roles ("What do you want to do?"), sign-in with mobile number and PIN.
- Map of real places in Al Dhafra (OpenStreetMap), each with its source, and directions in Google Maps or Apple Maps.
- Family shop page: story (translated for the visitor, original one tap away), products, cash order with a note and an optional map pin.
- Printable QR card (A6) and sticker for each family stall.
- Bookings screen: the family accepts, declines and completes orders; both sides see changes live.
- Chat between visitor and family, translated in both directions as messages arrive.
- Emergency numbers screen in every language.
- Installable (PWA) with offline copies of visited screens.

Only real data is shown. Each family picks its own spot by tapping the map, using their phone's location, or pasting a Google Maps link.

## Proof

Test results with real people will be added here for Milestone 3 (15 Dec): time to complete, messages understood, ratings, quotes, screenshots and a screen recording.

## Run it

Requirements: Node.js 22.

```bash
npm ci
npm run dev            # http://localhost:3000
```

The database is a single SQLite file (`data/rafeeq.db`). On first start it gets only real, checked public places (each with its source). Families, shops and guides add themselves in the app and pick their spot on the map.

Invented test data is loaded only for automated tests (`SEED=demo`), never in production. Test accounts (PIN `1234`):

| Who | Mobile |
|---|---|
| Mohamed (visitor, Arabic) | 0500000001 |
| Mohamed (family shop "Mohamed's Family Dates", Arabic) | 0500000002 |
| Anna (visitor, Russian) | 0500000021 |
| Ravi (visitor, Hindi) | 0500000022 |

### Settings (environment variables)

| Name | Needed | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | For real translation | Server-side only. Set it in the hosting panel, never in the code. Without it, chats show the original text. |
| `AI_MODEL` | No | Translation model. Default `claude-opus-5-5`. |
| `DB_PATH` | No | Database file. Default `data/rafeeq.db` (`/data/rafeeq.db` in Docker). |
| `SEED` | No | `demo` adds invented test data (tests only); `off` adds nothing. |
| `SEED_PIN` | Tests only | PIN for the test accounts. |
| `PUBLIC_URL` | Recommended | Public address used in printed QR codes, e.g. `https://rafeeq.example.com`. |
| `TRANSLATOR=mock` | Tests only | Fake translator that prefixes `[lang]`, used in CI. |

## Tests

```bash
npm run lint
npm run typecheck
npm test               # unit tests (Vitest)
npm run build
npx playwright test    # end-to-end, phone 375x812 and desktop 1440x900
```

The end-to-end suite runs the full flow: a Russian-speaking visitor orders from an Arabic-speaking family, the family accepts, and they chat with translation in both directions.

## Deploy

The `Dockerfile` builds a small production image. On Dokploy (or any Docker host):

1. Create an application from this repository, build type **Dockerfile**.
2. Add a volume mounted at `/data` so the database survives restarts.
3. Add the environment variables above (at least `PUBLIC_URL`; `ANTHROPIC_API_KEY` for real translation).
4. Expose port `3000` with HTTPS on your domain.

## Technology

Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, SQLite (better-sqlite3), Server-Sent Events for live updates, Leaflet + OpenStreetMap, the Anthropic API for translation (server-side, cached per message and language), Vitest and Playwright.

All code in this repository was written during the hackathon, from 1 December 2026. Open-source libraries are listed in `package.json`.

## Plan

See [docs/PLAN.md](docs/PLAN.md).
