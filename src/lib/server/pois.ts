import "server-only";
import fs from "node:fs";
import { inAlDhafra, overpassQuery, parseOverpass, type Poi } from "@/lib/pois";
import { db } from "./db";

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // refresh weekly
const OVERPASS_URL = process.env.OVERPASS_URL || "https://overpass-api.de/api/interpreter";
let running: Promise<void> | null = null;

function savePois(pois: Poi[]) {
  const d = db();
  const add = d.prepare("INSERT OR REPLACE INTO pois (id, cat, name, name_ar, name_en, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)");
  d.transaction(() => {
    d.prepare("DELETE FROM pois").run();
    for (const p of pois) add.run(p.id, p.cat, p.name, p.nameAr, p.nameEn, p.lat, p.lng);
    d.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('pois_at', ?)").run(String(Date.now()));
  })();
}

async function fetchPois(): Promise<Poi[]> {
  // Tests load a saved Overpass answer instead of the internet.
  if (process.env.POIS_FIXTURE) return parseOverpass(JSON.parse(fs.readFileSync(process.env.POIS_FIXTURE, "utf8")));
  const res = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "RafeeqAlDhafra/1.0 (community app)" },
    body: new URLSearchParams({ data: overpassQuery() }),
    signal: AbortSignal.timeout(150_000),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  return parseOverpass(await res.json());
}

/** Start a refresh in the background when the saved copy is missing or a week old. Never blocks. */
export function ensurePois() {
  if (running || process.env.POIS === "off") return;
  const row = db().prepare("SELECT value FROM meta WHERE key = 'pois_at'").get() as { value: string } | undefined;
  if (row && Date.now() - Number(row.value) < MAX_AGE_MS) return;
  running = fetchPois()
    .then((pois) => {
      if (pois.length) savePois(pois);
      console.log(`pois: saved ${pois.length} places from OpenStreetMap`);
    })
    .catch((err) => console.warn("pois: refresh failed", String(err)))
    .finally(() => {
      running = null;
    });
  return running;
}

export function listPois(): Poi[] {
  return (db()
    .prepare("SELECT id, cat, name, name_ar AS nameAr, name_en AS nameEn, lat, lng FROM pois")
    .all() as Poi[]).filter((p) => inAlDhafra(p.lat, p.lng)); // also hides places saved before the outline existed
}
