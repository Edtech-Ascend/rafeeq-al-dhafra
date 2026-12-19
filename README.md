# Rafeeq Al Dhafra · رفيق الظفرة

A phone-first web app that connects **visitors** to Al Dhafra with the **local people** who can host them: family producers, home kitchens, craftswomen, young guides and experience hosts. Every chat is translated live, payment is cash directly to the local person, and every family stall gets a QR code so visitors can order again after they go home.

Built for the **Tatweer Hackathon, Edition 2 (Al Dhafra), Track 2: Community — "From visitors to opportunity"**. Team leader: Mohamed Hassan Abdelgadir. Team member: Hossam Ibrahim Saber Aly.

## The problem

Hundreds of thousands of people visit Al Dhafra every year, most of them for Liwa Festival. Many do not speak Arabic, and most cannot find the families and young people who could host them or sell to them. Visitors buy from whatever stall they pass, and when the festival ends the connection ends too.

## Who gains, and what they gain

| Who | What they gain |
|---|---|
| Family producers, home kitchens, craftswomen | A shop page, a printable QR for their stall, orders from visitors they could not talk to before, and repeat orders after the festival. |
| Young people of Al Dhafra | Paid work as guides, photographers, drivers, delivery riders and hosts, through help requests that reach them as phone alerts. |
| Visitors | One place to find local people and places on a map, talk in their own language, and pay cash with no surprises. |

The app never handles money: every price says "pay cash to the provider". This keeps the project free of payment licensing and fees.

## Try it

- **Live app:** https://rafeeq.ascendinnovations.io
- **Judges' page (one link for everything):** https://rafeeq.ascendinnovations.io/demo (short link: `/showcase`). It has the story video, screenshots of every feature in the visitor's language, install steps with a QR code, the team, and a form for tester feedback (`/demo#feedback`).
- **Proof for the judges in one file:** [JUDGES.md](JUDGES.md) (how it works, data flow and data structure, how to run it, what is new, what is live and what is not).
- **Source code:** this repository, branch `main`. Every change reaches `main` through a pull request with checks, and the live site redeploys from `main` automatically.

## What works now (19 Dec 2026)

<p>
<img src="public/demo/features/en/talk.jpg" width="200" alt="Talk face to face">
<img src="public/demo/features/en/help.jpg" width="200" alt="Help in one tap">
<img src="public/demo/features/en/map.jpg" width="200" alt="Map of Al Dhafra">
<img src="public/demo/features/en/sos.jpg" width="200" alt="Emergency help">
</p>

**For visitors**
- **Talk face to face:** put the phone between two people; each one speaks and the phone says it in the other language.
- **Chat in your own language:** messages are translated both ways as they arrive. Arabic dialects (Emirati and others) are understood, and Arabic output is always Modern Standard Arabic.
- **Help in one tap:** ask for a ride, food, a guide or a photographer. Matching local people get a phone alert; the sender and the team see whether it was delivered.
- **Book real experiences:** pick a time, get a QR ticket, pay cash on the day.
- **Map of Al Dhafra only:** family shops, farms, mosques, fuel and health, with search, "Open now", satellite view and "Near me". Directions open in Google Maps, Apple Maps or Waze.
- **Emergency (SOS):** choose what happened; Rafeeq shows the right UAE number, a sentence to say in Arabic, and your location.
- **Ratings you can trust:** stars and reviews after each order, with a short summary.
- **15 languages** with right-to-left layout for Arabic, Urdu and Persian; in-app guide ("?" button, "Show me" tours); installable app (PWA) with an Install button and steps for every device.

**For local people**
- **Sign up as Visitor or Local**, each with its own short form; sign in with mobile number and PIN. Optional UAE PASS check (test mode until our UAE PASS account is ready) and WhatsApp number check.
- **Sell from home:** shop page, products, cash orders on pickup, no commission. Each local sets their place with a map pin, their phone location or a Google Maps link.
- **QR code for the stall:** printable card and sticker, so visitors can order again after they go home.
- **Host experiences:** set times and seats, scan visitors' QR tickets to check them in.
- **Pick roles** (family products, guiding, photos, home cooking, crafts, rentals, delivery) and get matching help requests.

**For the Rafeeq team**
- **Team page (`/admin`):** approve new providers before they appear on the map; lists of admins, locals and visitors; reports, pause, ban and unban; hold suspicious ratings; approve tester feedback before it shows and download it as CSV.

The live site has **real data only**: checked public places (each with its source), OpenStreetMap services, and what real people add. There are no invented shops or people on the live site.

## Proof: tested by real people

7 people outside the team used the live app themselves (13 Dec 2026): 2 visitors, 4 UAE residents (one wrote in Arabic) and 1 small business owner. 6 filmed themselves using it, and all rated it 5/5. Their videos and words are on [/demo#feedback](https://rafeeq.ascendinnovations.io/demo#feedback); each entry was approved by the team before it was shown.

- "Talk face to face" was the most used and most praised feature: a visitor who was lost and could not speak Arabic said it was what helped them.
- Testers used the map most for food, washrooms and nearby services.
- A tester who received home-shop orders found the flow easy; another said the team approval step could prevent scams.
- Most testers were outside Al Dhafra, so the next round is on site with people who live there.

Full details, including what is live and what is in test mode: [JUDGES.md](JUDGES.md).

## Changes since Milestone 3 (15 Dec)

- Added [JUDGES.md](JUDGES.md): one file with the data flow and data structure diagrams, technical notes, how to run it, what is new, and a clear list of what is live and what is in test mode.
- This README: the tester results above replace the old placeholder, and this section.
- Fixed (19 Dec, PR #40): when a message had several sentences, the free translator returned only the first one (seen in "Talk face to face"). It now translates one sentence at a time.
- Changed (19 Dec): in "Talk face to face", what someone says into the mic is now read aloud in the other language by itself; typed text still plays only when the speaker is tapped.
- Otherwise the app code is unchanged since 11 Dec 2026; the live site runs the same `main` the judges see.

## Run it

Requirements: Node.js 22.

```bash
npm ci
npm run dev            # http://localhost:3000
```

The database is a single SQLite file (`data/rafeeq.db`). On first start it gets only real, checked public places (each with its source). Families, shops and guides add themselves in the app and pick their spot on the map.

Invented test shops and people load only with `SEED=demo` (automatic tests and screenshots); on any other start they are removed. Test accounts with `SEED=demo` (PIN `1234` locally):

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
| `SEED_PIN` | Only with `SEED=demo` | PIN for the test accounts. |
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

The end-to-end suite covers sign-up and sign-in, ordering and translated chat (a Russian-speaking visitor and an Arabic-speaking family), experiences and tickets, help requests and SOS, Talk, search, the in-app guide, the team page, tester feedback and the /demo page. GitHub Actions runs all of it on every pull request.

## Deploy

The `Dockerfile` builds a small production image. Easiest on Dokploy: **Compose** with `./docker-compose.yml` (app + free LibreTranslate), then add the domain to service `app`, port 3000. Or by hand on any Docker host:

1. Create an application from this repository, build type **Dockerfile**.
2. Add a volume mounted at `/data` so the database survives restarts.
3. Add a second application from the Docker image `libretranslate/libretranslate` (port 5000, a volume at `/home/libretranslate/.local` so models download once). Optional: `LT_LOAD_ONLY=en,ar,hi,ur,bn,ru,zh,fr,de,es,tr,fa,tl` to load only the languages we use.
4. Add the environment variables above (at least `PUBLIC_URL` and `LIBRETRANSLATE_URL`).
5. Expose port `3000` with HTTPS on your domain.

## Technology

Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, SQLite (better-sqlite3), Server-Sent Events for live updates, Web Push for alerts, Leaflet + MapLibre with OpenFreeMap / OpenStreetMap, free self-hosted translation (LibreTranslate, Jais 2 for Arabic dialects, IndicTrans2 for Malayalam and Tamil; optional Anthropic API), cached per message and language, Vitest and Playwright.

All licences are listed in [docs/LICENSES.md](docs/LICENSES.md): everything is free and allowed for commercial use.

The Al Dhafra Region outline used to pick what the map shows is simplified from [Who's On First](https://whosonfirst.org) (CC BY 4.0).

Map marker icons are [Material Symbols](https://github.com/google/material-design-icons) by Google (Apache License 2.0).
Malayalam and Tamil translation uses [IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) by AI4Bharat (MIT License) with [IndicTransToolkit](https://github.com/VarunGumma/IndicTransToolkit) (MIT License).
The in-app guide ("?" button, welcome cards, "Show me" tours) uses [driver.js](https://github.com/kamranahmedse/driver.js) by Kamran Ahmed (MIT License). Guide texts are in `src/lib/i18n` (`guide`); topics and the elements they point at are in `src/lib/guide.ts`.

All code in this repository was written during the hackathon, from 1 December 2026. Open-source libraries are listed in `package.json`.

## Team

Mohamed Hassan Abdelgadir (team leader) and Hossam Ibrahim Saber Aly.

## Plan

See [docs/PLAN.md](docs/PLAN.md).
