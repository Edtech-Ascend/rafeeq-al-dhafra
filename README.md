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

Real places are checked and each shows its source. Demo shops and people for the hackathon are marked "Sample" on every screen. Each family picks its own spot by tapping the map, using their phone's location, or pasting a Google Maps link.

## Proof

Test results with real people will be added here for Milestone 3 (15 Dec): time to complete, messages understood, ratings, quotes, screenshots and a screen recording.

## Run it

Requirements: Node.js 22.

```bash
npm ci
npm run dev            # http://localhost:3000
```

The database is a single SQLite file (`data/rafeeq.db`). On first start it gets only real, checked public places (each with its source). Families, shops and guides add themselves in the app and pick their spot on the map.

The live site has real data only: checked real places, OpenStreetMap services and what real users add. Invented demo shops and people load only with `SEED=demo` (tests and screenshots); on any other start they are removed. Demo accounts with `SEED=demo` (PIN `1234` locally):

| Who | Mobile |
|---|---|
| Mohamed (visitor, Arabic) | 0500000001 |
| Mohamed (family shop "Mohamed's Family Dates", Arabic) | 0500000002 |
| Anna (visitor, Russian) | 0500000021 |
| Ravi (visitor, Hindi) | 0500000022 |

### Settings (environment variables)

| Name | Needed | What it does |
|---|---|---|
| `LIBRETRANSLATE_URL` | For free translation (default) | Address of our own LibreTranslate server, e.g. `http://libretranslate:5000`. Free and open source. Without any translator, chats show the original text. |
| `LIBRETRANSLATE_KEY` | No | Only if your LibreTranslate server requires keys. |
| `INDIC_URL` | For Malayalam and Tamil | Address of our IndicTrans2 service (`services/indictrans`, MIT, by AI4Bharat), e.g. `http://indictrans:5000`. LibreTranslate has no Malayalam or Tamil; with this set they go through English. |
| `HF_TOKEN` | For the IndicTrans2 service | A free Hugging Face read token from an account that accepted the IndicTrans2 models once. Set in the hosting panel only. |
| `ANTHROPIC_API_KEY` | Optional (paid) | Better AI translation, used only when `LIBRETRANSLATE_URL` is not set. Server-side only: set it in the hosting panel, never in the code. |
| `AI_FOR_ARABIC` | No | `1` = messages to or from Arabic use the AI (understands Emirati, Saudi and other dialects) while other languages stay on the free translator. Needs `ANTHROPIC_API_KEY`. |
| `LOCAL_AI_URL` | No | Free dialect translation: an OpenAI-style server (llama.cpp) running Jais 2, e.g. `https://jais.example.com/v1`. Arabic to or from English goes to it; Arabic to another language goes Jais (to English) then LibreTranslate. If it is off or slower than `LOCAL_AI_TIMEOUT_MS` (default 12000), the free translator is used. |
| `LOCAL_AI_KEY` | No | The key that server expects. Set it in the hosting panel only. |
| `AI_MODEL` | No | AI translation model. Default `claude-opus-5-5`. |
| `DB_PATH` | No | Database file. Default `data/rafeeq.db` (`/data/rafeeq.db` in Docker). |
| `SEED` | No | Default `real`: real places only, and any sample data is removed. `demo`: also invented shops and people marked "Sample" (tests and screenshots only). `off`: nothing. |
| `ADMIN_PHONES` | Yes | Mobile numbers of the Rafeeq team who approve new providers, comma separated. |
| `SEED_PIN` | For the demo | PIN for the demo accounts. Set it in the hosting panel. |
| `PUBLIC_URL` | Recommended | Public address used in printed QR codes, e.g. `https://rafeeq.example.com`. |
| `NEXT_PUBLIC_MAP_STYLE` | No | Map style. Default OpenFreeMap "liberty" (free, commercial use allowed). |
| `OVERPASS_URL` | No | Where everyday services (mosques, toilets, ATMs…) are read from OpenStreetMap. Default `https://overpass-api.de/api/interpreter`, refreshed weekly. `POIS=off` turns it off. |
| `UAEPASS_ENV` | No | `staging` (default, UAE PASS public test client) or `production`. |
| `UAEPASS_CLIENT_ID`, `UAEPASS_CLIENT_SECRET` | For production | Our own UAE PASS client after onboarding (UAE trade licence needed). Hosting panel only. |
| `WHATSAPP_NUMBER`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` | For phone checks | WhatsApp Cloud API number and webhook secrets. The webhook is `/api/whatsapp/webhook`. Receiving messages is free. Hosting panel only. |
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

The `Dockerfile` builds a small production image. Easiest on Dokploy: **Compose** with `./docker-compose.yml` (app + free LibreTranslate), then add the domain to service `app`, port 3000. Or by hand on any Docker host:

1. Create an application from this repository, build type **Dockerfile**.
2. Add a volume mounted at `/data` so the database survives restarts.
3. Add a second application from the Docker image `libretranslate/libretranslate` (port 5000, a volume at `/home/libretranslate/.local` so models download once). Optional: `LT_LOAD_ONLY=en,ar,hi,ur,bn,ru,zh,fr,de,es,tr,fa,tl` to load only the languages we use.
4. Add the environment variables above (at least `PUBLIC_URL` and `LIBRETRANSLATE_URL`).
5. Expose port `3000` with HTTPS on your domain.

## Technology

Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, SQLite (better-sqlite3), Server-Sent Events for live updates, Leaflet + OpenStreetMap, free self-hosted LibreTranslate for translation (optional Anthropic API), cached per message and language, Vitest and Playwright.

The Al Dhafra Region outline used to pick what the map shows is simplified from [Who's On First](https://whosonfirst.org) (CC BY 4.0).

Map marker icons are [Material Symbols](https://github.com/google/material-design-icons) by Google (Apache License 2.0).
Malayalam and Tamil translation uses [IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) by AI4Bharat (MIT License) with [IndicTransToolkit](https://github.com/VarunGumma/IndicTransToolkit) (MIT License).
The in-app guide ("?" button, welcome cards, "Show me" tours) uses [driver.js](https://github.com/kamranahmedse/driver.js) by Kamran Ahmed (MIT License). Guide texts are in `src/lib/i18n` (`guide`); topics and the elements they point at are in `src/lib/guide.ts`.

All code in this repository was written during the hackathon, from 1 December 2026. Open-source libraries are listed in `package.json`.

## Plan

See [docs/PLAN.md](docs/PLAN.md).
