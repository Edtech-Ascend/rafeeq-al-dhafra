# Rafeeq Al Dhafra - build plan

Owner: Mohamed. Hackathon: Tatweer Edition 2, Track 2 Community. All dates 23:59 UAE.

## Decisions (3 Dec 2026)
- Next.js 16 (App Router) + TypeScript + Tailwind 4, installable PWA.
- SQLite (better-sqlite3) on a Docker volume, one container on the Dokploy server. Realtime chat with Server-Sent Events.
- Own sign-in: name + phone + 4-6 digit PIN (hashed with scrypt), session cookie. No third-party account needed.
- Leaflet + OpenStreetMap, links out to Google / Apple Maps for directions.
- Own JSON dictionaries for 15 languages; RTL for Arabic, Urdu, Persian.
- Translation and AI guide only through our server (`/api/...`), key in hosting env only. Translations cached in the database. Without a key the app uses a clearly marked test translator (used in CI).
- Cash only: the app never handles money.

## Status 10 Dec 2026
Done and live: everything in the Check-in 2 list below, plus help requests with phone alerts, face-to-face Talk, experiences with QR tickets and check-in, ratings and reviews, team page (approvals, reports, bans, rating checks), UAE PASS check (test mode), WhatsApp number check, in-app guide, install button, the /demo page for judges with tester feedback, and Malayalam/Tamil translation. All sample data removed from the live site (owner, 10 Dec).
Still to do: test with 2+ real people and write up the results (15 Dec), final README proof section and demo video (19 Dec).

## By 10 Dec - Check-in 2 (plan + first work)
1. Repo, skills, CI (lint, types, unit, build, Playwright phone + desktop), Docker image for Dokploy.
2. Language picker (15 languages), RTL, bottom tab bar (Home, Map, Chat, Bookings, Me).
3. Sign-up with roles (big picture buttons), sign-in, sign-out.
4. Map of real places in Al Dhafra (each with its source).
5. Family shop page + printable QR (A6 card, sticker) + visitor order (cash, map pin or note) + family accepts.
6. Translated text chat between visitor and shop/provider, with "original" toggle.
7. SOS screen in every language.

## By 15 Dec - Milestone 3 (tested with 2+ real people)
- Request a guide -> nearby guides notified -> first Accept wins -> live location -> translated chat (text + voice) -> two-way rating.
- Face-to-face translation mode (split screen, mic, spoken output).
- Test with 2+ real people; record times, understanding, ratings, quotes, screenshots, a screen recording.

## By 19 Dec - Final
- Experiences + check-in QR, passport + deals, calendar, stories map with audio, courses + badges, AI guide, delivery to camps, crafts market, home kitchens, live talk mode.
- English README (problem, who gains, what they gain, proof, how to run), 2-3 min demo video, test results.

## If time runs short
translation chat > guide request > family shop/QR > experiences > ratings > passport > calendar > stories > courses > the rest.
