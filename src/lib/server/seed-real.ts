import type Database from "better-sqlite3";

// Real public places in Al Dhafra. Each one is checked against the source given.
// Families, shops and guides are NOT added here: they add themselves in the app.
type RealPlace = { kind: string; name: string; story: string; lat: number; lng: number; hours: string; icon: string; source: string };

export const REAL_PLACES: RealPlace[] = [
  {
    kind: "landmark",
    name: "Moreeb Dune (Tal Moreeb)",
    icon: "⛰️",
    // Wikipedia gives 22.983, 53.783; PeakVisor gives 22.980287, 53.786294. We use PeakVisor (more precise).
    lat: 22.980287,
    lng: 53.786294,
    hours: "Open all day",
    story:
      "One of the tallest sand dunes in the UAE, about 25 km south of Liwa Oasis in the Empty Quarter. " +
      "The Liwa festival is held around the dune from 11 December 2026 to 2 January 2027, with desert sports, a heritage village, falconry and Emirati majlis.",
    source: "https://en.wikipedia.org/wiki/Moreeb_Dune",
  },
  {
    kind: "town",
    name: "Mezaira'a, Liwa",
    icon: "🌴",
    // USGS place list on Wikipedia "Liwa Oasis": Muzayri` 23.13861, 53.78722.
    lat: 23.13861,
    lng: 53.78722,
    hours: "",
    story:
      "The main town of Liwa Oasis and its centre for trade. " +
      "The Liwa Dates Festival takes place in Liwa City every July during the rutab harvest; in July 2026 it had about 80,000 visitors.",
    source: "https://en.wikipedia.org/wiki/Liwa_Oasis",
  },
];

export function seedReal(db: Database.Database) {
  const add = db.prepare(
    "INSERT INTO places (owner_id, kind, name, story, story_lang, lat, lng, hours, icon, source, is_sample) VALUES (NULL, ?, ?, ?, 'en', ?, ?, ?, ?, ?, 0)",
  );
  db.transaction(() => {
    for (const p of REAL_PLACES) add.run(p.kind, p.name, p.story, p.lat, p.lng, p.hours, p.icon, p.source);
  })();
}
