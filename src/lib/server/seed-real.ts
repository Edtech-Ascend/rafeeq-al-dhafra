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
  {
    kind: "town",
    name: "Madinat Zayed",
    icon: "🏙️",
    // Wikipedia coordinates block: 23.65222, 53.65361.
    lat: 23.65222,
    lng: 53.65361,
    hours: "",
    story:
      "The largest town of Al Dhafra and its centre of government, founded in 1968, about 180 km south-west of Abu Dhabi city. " +
      "Shops, banks, hospitals and fuel are here, so it is a good stop before driving on to Liwa.",
    source: "https://en.wikipedia.org/wiki/Madinat_Zayed",
  },
  {
    kind: "town",
    name: "Ghayathi",
    icon: "🌾",
    // Wikipedia coordinates block: 23.8425, 52.81.
    lat: 23.8425,
    lng: 52.81,
    hours: "",
    story: "A farming town about 20 km from the coast that grew from a Bedouin settlement. It is the main stop between Ruwais and Madinat Zayed.",
    source: "https://en.wikipedia.org/wiki/Ghayathi",
  },
  {
    kind: "town",
    name: "Al Dhannah (Ruwais)",
    icon: "🏭",
    // Wikipedia coordinates block: 24.10333, 52.58361.
    lat: 24.10333,
    lng: 52.58361,
    hours: "",
    story: "A coastal town built around the Ruwais refinery, with a planned housing area, a mall and parks. Boats to Sir Bani Yas leave from the nearby Jebel Dhanna coast.",
    source: "https://en.wikipedia.org/wiki/Ruwais",
  },
  {
    kind: "landmark",
    name: "Sir Bani Yas Island",
    icon: "🦒",
    // Wikipedia coordinates block: 24.333, 52.6 (centre of the island).
    lat: 24.333,
    lng: 52.6,
    hours: "",
    story:
      "An island nature reserve where Arabian oryx, gazelles and giraffes roam free. " +
      "It also has the ruins of a Christian monastery from about 1,400 years ago, and resorts.",
    source: "https://en.wikipedia.org/wiki/Sir_Bani_Yas",
  },
  {
    kind: "heritage",
    name: "Dalma Island",
    icon: "🏝️",
    // Wikipedia coordinates block: 24.517, 52.317 (centre of the island).
    lat: 24.517,
    lng: 52.317,
    hours: "",
    story: "An island about 42 km off the coast, once a pearl-diving centre, with very old archaeological sites, sand dunes and a small airport.",
    source: "https://en.wikipedia.org/wiki/Dalma_Island",
  },
];

/** Adds the real places that are not in the database yet (runs on every start, so new ones reach the live site). */
export function seedReal(db: Database.Database) {
  const add = db.prepare(
    `INSERT INTO places (owner_id, kind, name, story, story_lang, lat, lng, hours, icon, source, is_sample)
     SELECT NULL, ?, ?, ?, 'en', ?, ?, ?, ?, ?, 0 WHERE NOT EXISTS (SELECT 1 FROM places WHERE owner_id IS NULL AND name = ?)`,
  );
  db.transaction(() => {
    for (const p of REAL_PLACES) add.run(p.kind, p.name, p.story, p.lat, p.lng, p.hours, p.icon, p.source, p.name);
  })();
}
