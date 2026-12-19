# Rafeeq Al Dhafra: proof for the judges

Tatweer Hackathon Edition 2, **Track 2: Community**. Team: Mohamed Hassan Abdelgadir (leader) and Hossam Ibrahim Saber Aly.

Everything a judge needs is on this page. Each claim links to the place where you can check it.

| What | Where |
|---|---|
| Working MVP (one link for everything) | https://rafeeq.ascendinnovations.io/demo |
| Live app | https://rafeeq.ascendinnovations.io |
| Tester feedback, photos and videos | https://rafeeq.ascendinnovations.io/demo#feedback |
| Story video (also in this repo) | [public/demo/media/en/story.mp4](public/demo/media/en/story.mp4) |
| Source code | this repository, branch `main` (156 commits since 3 Dec 2026, every change through a pull request with checks) |

## 1. Hardware

Rafeeq is a software product: a phone web app that installs like an app. There is **no custom hardware**. What it runs on:

- **Visitors' and locals' own phones.** Voice in "Talk face to face" uses only the phone browser's built-in speech recognition and speech output ([src/lib/speech.ts](src/lib/speech.ts)), so there is nothing to buy.
- **One company server** (Docker, managed with Dokploy, no GPU) runs three containers: the app, LibreTranslate and IndicTrans2 ([docker-compose.yml](docker-compose.yml)).
- **One office PC** runs Jais 2 8B on its CPU for Arabic dialects, reached by the server through an encrypted tunnel. If it is off or slow, the app falls back to the free translator by itself.

Proof that it works on real phones: the screenshots of every feature in 15 languages in [public/demo/features/](public/demo/features/) (taken from the running app), the story video above, and the videos that 6 testers recorded of themselves using the app on [/demo#feedback](https://rafeeq.ascendinnovations.io/demo#feedback).

## 2. How it works

### Data flow

```mermaid
flowchart LR
  V["Visitor phone<br/>(any of 15 languages)"] -- "HTTPS, cookie session" --> APP
  L["Local person phone<br/>(family shop, guide, host)"] -- "HTTPS" --> APP
  T["Rafeeq team<br/>/admin"] -- "approve / ban / hold" --> APP
  subgraph SERVER["Company server (Docker)"]
    APP["Next.js app<br/>pages + server actions + API"]
    DB[("SQLite<br/>/data/rafeeq.db")]
    LT["LibreTranslate<br/>(13 languages)"]
    IT["IndicTrans2<br/>(Malayalam, Tamil)"]
    APP <--> DB
    APP --> LT
    APP --> IT
  end
  APP -- "Arabic dialect in" --> J["Jais 2 on office PC<br/>(tunnel, optional)"]
  APP -- "Server-Sent Events<br/>(live chat, orders, help)" --> V
  APP -- "Web Push alerts" --> L
  OSM["OpenStreetMap<br/>(Overpass, weekly)"] --> APP
  V -- "Open in maps" --> GM["Google Maps / Apple Maps / Waze"]
```

1. A visitor picks a language, signs up as Visitor (or a local signs up as Local, and the team approves them before they show on the map).
2. The map shows only places inside the Al Dhafra Region outline: real public places checked against a source, everyday services from OpenStreetMap, and places that approved locals pinned themselves.
3. Every chat message is saved once in the sender's language. Each reader gets it translated into their own language; each translation is cached in the `translations` table so it is made only once.
4. A help request ("I need a guide / ride / food") is matched to approved locals with the right role, who get a phone alert (Web Push). The first to accept gets a translated chat with the visitor. The sender and the team see whether each alert was delivered.
5. Orders and experience bookings are paid **in cash to the local person**. The app never handles money. A booking gives a QR ticket that the host scans to check the visitor in.
6. Only people who actually ordered, booked or were helped can rate; suspicious ratings are held for the team.

### Translation routing (the core of the app)

```mermaid
flowchart TD
  M["Message from language A to language B"] --> C{"Already in cache?"}
  C -- yes --> OUT["Show translation"]
  C -- no --> A{"From Arabic and Jais is up?"}
  A -- yes --> J["Jais 2: Emirati or other dialect to English"] --> N{"B is English?"}
  N -- yes --> OUT
  N -- no --> LT
  A -- no --> I{"A or B is Malayalam / Tamil?"}
  I -- yes --> IT["IndicTrans2 via English"] --> OUT
  I -- no --> LT["LibreTranslate"] --> OUT
  LT -. "into Arabic" .-> MSA["Always Modern Standard Arabic"]
```

Code: [src/lib/server/translate.ts](src/lib/server/translate.ts).

### Data structure

One SQLite file, created by [src/lib/server/db.ts](src/lib/server/db.ts), [src/lib/server/experiences.ts](src/lib/server/experiences.ts) and [src/lib/server/feedback.ts](src/lib/server/feedback.ts).

```mermaid
erDiagram
  users ||--o{ places : owns
  users ||--o{ sessions : "signed in"
  places ||--o{ products : sells
  places ||--o{ orders : receives
  orders ||--o{ order_items : contains
  users ||--o{ orders : "places (visitor)"
  users ||--o{ chats : "a / b"
  chats ||--o{ messages : has
  messages ||--o{ translations : "cached per language"
  users ||--o{ help_requests : asks
  help_requests ||--o{ help_recipients : "alert sent to"
  places ||--o{ experiences : offers
  experiences ||--o{ experience_slots : "times"
  experience_slots ||--o{ exp_bookings : "QR tickets"
  users ||--o{ reviews : "writes / receives"
  users ||--o{ push_subs : "phone alerts"
  users ||--o{ reports : files
```

Other tables: `pois` (OpenStreetMap services), `follows` (visitors who follow a stall, for repeat orders), `blocks`, `bans`, `phone_checks` (WhatsApp number check), `user_devices`, `chat_reads`, `feedback` (tester feedback, shown only after the team approves it), `meta`, `server_keys`.

## 3. Technical notes

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, SQLite (better-sqlite3), Server-Sent Events, Web Push, Leaflet + MapLibre on OpenFreeMap / OpenStreetMap, LibreTranslate, IndicTrans2, Jais 2, Vitest, Playwright. Every library and model is free and allowed for commercial use: [docs/LICENSES.md](docs/LICENSES.md).

**Where things are:**

| Part | Files |
|---|---|
| Pages (map, chat, talk, help, SOS, bookings, tickets, admin, demo) | [src/app/](src/app/) |
| Database and seeding of real places | [src/lib/server/db.ts](src/lib/server/db.ts), [src/lib/server/seed-real.ts](src/lib/server/seed-real.ts) |
| Translation | [src/lib/server/translate.ts](src/lib/server/translate.ts), [services/indictrans/](services/indictrans/) |
| Help requests and matching | [src/lib/help.ts](src/lib/help.ts), [src/lib/server/help.ts](src/lib/server/help.ts), [src/lib/server/push.ts](src/lib/server/push.ts) |
| Trust (levels, limits, reports, suspicious ratings) | [src/lib/trust.ts](src/lib/trust.ts), [src/lib/ratings.ts](src/lib/ratings.ts) |
| Al Dhafra map outline and OSM services | [src/lib/pois.ts](src/lib/pois.ts), [src/lib/geo.ts](src/lib/geo.ts) |
| Emergency numbers and phrases | [src/lib/emergency.ts](src/lib/emergency.ts) |
| 15 languages | [src/lib/i18n/](src/lib/i18n/) |
| Stall QR code | [src/app/places/[id]/qr/page.tsx](src/app/places/[id]/qr/page.tsx) |

**Run it on your computer** (Node.js 22):

```bash
npm ci
SEED=demo SEED_PIN=1234 TRANSLATOR=mock npm run dev   # http://localhost:3000
```

`SEED=demo` adds sample shops and people (marked "Sample") so you can try ordering and chat without real accounts; sign in with mobile `0500000001` (visitor) or `0500000002` (family shop) and PIN `1234`. `TRANSLATOR=mock` shows a visible fake translation (`[ru] ...`) so you need no translation server. For real translation, run `docker compose up` instead, which starts LibreTranslate and IndicTrans2 next to the app. All settings are in the [README](README.md#settings-environment-variables).

**Check it:**

```bash
npm run lint && npm run typecheck
npm test                 # 78 unit tests (Vitest)
npx playwright test      # 72 end-to-end runs (36 tests on phone 375x812 and on desktop 1440x900)
```

GitHub Actions runs all of these on every pull request ([.github/workflows/](.github/workflows/)).

## 4. Novelty: what is new and where to see it

| What is new | Why it matters in Al Dhafra | Where to see it |
|---|---|---|
| **Dialect in, Modern Standard Arabic out.** Emirati and other Arabic dialects are read by a local Arabic model (Jais 2), and anything translated into Arabic is always written in Modern Standard Arabic. | Locals speak dialect; generic translators misread it. Visitors need one clear Arabic. | [translate.ts](src/lib/server/translate.ts), Talk and Chat in the live app |
| **Free, self-hosted translation for the languages Al Dhafra actually speaks**, including Malayalam and Tamil through IndicTrans2, routed per language pair and cached per message. | Many residents and workers speak South Asian languages that common free translators do not cover. No per-message cost. | [translate.ts](src/lib/server/translate.ts), [services/indictrans/](services/indictrans/) |
| **"Talk face to face"**: one phone between two people, each speaks in their own language and the phone says it in the other's, using only the phone's built-in voice. | Works at a stall, a farm gate or a petrol station without either person installing anything. | [/talk](https://rafeeq.ascendinnovations.io/talk), [src/lib/speech.ts](src/lib/speech.ts) |
| **Help in one tap matched to local young people by role**, with phone alerts and delivery status for the sender and the team. | Turns visitors' needs into paid work for young people of the region. | [src/lib/server/help.ts](src/lib/server/help.ts) |
| **Stall QR for repeat orders after the festival**, with cash-only orders and no commission. | Families keep the customer when the festival ends; no payment licence needed. | [places/[id]/qr](src/app/places/[id]/qr/page.tsx) |
| **Trust built in**: providers approved by the team before they appear, ratings only from real orders or bookings, trust levels that limit what new accounts can do, suspicious ratings held. | Testers named this as what would prevent scams. | [src/lib/trust.ts](src/lib/trust.ts), `/admin` |
| **Map limited to the Al Dhafra Region**, with only checked places (each shows its source) and OpenStreetMap services. | Testers used the map most for food, washrooms and nearby services. | [src/lib/pois.ts](src/lib/pois.ts), [/map](https://rafeeq.ascendinnovations.io/map) |

Existing apps each do one piece (a translator, a map, a marketplace). We know of none that joins live translation in the local dialect, local helpers and family sellers for one region.

## 5. What is real, and what is not

| Part | Status |
|---|---|
| App, map, sign-up, chat, Talk, help requests, SOS, shops, orders, experiences, tickets, ratings, team page | **Live** at https://rafeeq.ascendinnovations.io, used by real testers |
| Places on the live map | **Real.** Public places checked against a source (shown on each place), OpenStreetMap services, and places real users pinned. All invented sample data was removed from the live site on 10 Dec 2026. |
| Translation | **Live**: our own LibreTranslate, IndicTrans2 and Jais 2. Jais runs on an office PC; when it is off, Arabic dialect is read by LibreTranslate instead, which handles Modern Standard Arabic better than dialect. |
| Phone alerts for help requests | **Live** (Web Push). The phone must allow notifications. |
| Tester feedback, photos and videos | **Real**: 7 people outside the team, collected on the live site, shown only after team approval. |
| UAE PASS identity check | **Test mode**: uses the UAE PASS public staging client. Real UAE PASS needs our own client, which needs a UAE trade licence. |
| WhatsApp number check | **Built, needs a WhatsApp Cloud API number** to run live. |
| Sample shops and people | **Only in tests, screenshots and local runs** (`SEED=demo`), marked "Sample". Never on the live site. |
| Payments | **None by design.** Every price says "pay cash to the provider". |
| App stores | **Not in Google Play or the App Store yet.** It installs from the browser (steps for every device on /demo). |

## 6. Evidence from real users

7 people outside the team used the live app themselves (13 Dec 2026): 2 visitors, 4 UAE residents (one wrote in Arabic) and 1 small business owner. 6 filmed themselves using it. All rated it 5/5. Their videos and words are on [/demo#feedback](https://rafeeq.ascendinnovations.io/demo#feedback).

What we learned:

- **Language is the core value.** "Talk face to face" was the most used and most praised feature; a visitor who was lost and could not speak Arabic said it was what helped them.
- **Everyday needs beat sights.** Testers used the map most for food, washrooms and nearby services.
- **Both sides work.** A tester who received home-shop orders found the flow easy.
- **Trust sells.** A tester who tried the team approval page said it could prevent scams.
- **Our gap:** most testers were outside Al Dhafra, so their map location was not on site. Next round: people who live in Al Dhafra, on site.

What we changed because of testing and our own checks: sign-up now asks "Visitor or Local" first, each with its own short form; Talk no longer speaks by itself; questions are translated instead of answered; Malayalam and Tamil were added after we found the free translator had no models for them; the feedback form asks testers how they are linked to Al Dhafra and what they tried; the /demo page loads fast on phones.

## 7. Partnership

We have **no signed partnership** with an Al Dhafra entity. We claim no bonus points.

## 8. Feasibility: who runs it, what it costs

- **Who runs it:** the Rafeeq team approves providers, handles reports and reviews ratings on `/admin`.
- **What it costs to run:** one Docker server and free, self-hosted translation. No per-message translation fees, no payment fees (cash only), no map licence fees (OpenStreetMap / OpenFreeMap).
- **Who benefits:** family producers and young people of Al Dhafra earn from visitors; visitors and non-Arabic-speaking residents can find, ask and buy in their own language.
