import type { PoiCat } from "./pois";

// Understands what a visitor types in the map search, the way people type it into Google:
// "shop open near me", "مسجد قريب", "toilets", "dates farm Liwa". Other languages are first
// translated to English on the server, then read here.

type Target = { cat?: PoiCat; kind?: string };

const SYNONYMS: [string[], Target[]][] = [
  [["mosque", "masjid", "pray", "prayer", "مسجد", "مساجد", "جامع", "صلاة", "مصلى"], [{ cat: "mosque" }]],
  [["toilet", "toilets", "wc", "restroom", "bathroom", "washroom", "حمام", "حمامات", "دورة"], [{ cat: "toilets" }]],
  [["atm", "cash", "bank", "money", "صراف", "صرافة", "بنك", "فلوس", "كاش"], [{ cat: "atm" }]],
  [["food", "eat", "restaurant", "restaurants", "cafe", "coffee", "breakfast", "lunch", "dinner", "hungry", "مطعم", "مطاعم", "أكل", "اكل", "كافيه", "قهوة", "كوفي", "فطور", "غداء", "عشاء"], [{ cat: "food" }, { kind: "kitchen" }]],
  [["fuel", "petrol", "gas", "diesel", "station", "بترول", "بنزين", "محطة", "وقود", "ديزل"], [{ cat: "fuel" }]],
  [["hospital", "clinic", "doctor", "pharmacy", "medicine", "health", "مستشفى", "عيادة", "دكتور", "طبيب", "صيدلية", "دواء"], [{ cat: "health" }]],
  [["heritage", "museum", "fort", "history", "historic", "attraction", "sight", "sights", "visit", "tourist", "تراث", "متحف", "قلعة", "حصن", "تاريخ", "سياحة", "معالم"], [{ cat: "heritage" }, { kind: "heritage" }, { kind: "landmark" }]],
  [["supermarket", "grocery", "groceries", "mall", "market", "shopping", "سوبرماركت", "بقالة", "مول", "سوق", "تسوق"], [{ cat: "shop" }, { kind: "market" }, { kind: "stall" }]],
  [["shop", "shops", "store", "buy", "متجر", "محل", "دكان", "شراء"], [{ cat: "shop" }, { kind: "shop" }, { kind: "stall" }]],
  [["police", "شرطة"], [{ cat: "police" }]],
  [["farm", "farms", "dates", "date", "palm", "مزرعة", "مزارع", "تمر", "تمور", "نخل", "رطب"], [{ kind: "farm" }]],
  [["family", "home", "homemade", "handmade", "craft", "crafts", "أسر", "أسرة", "منتجات", "بيتي", "حرف"], [{ kind: "shop" }, { kind: "kitchen" }]],
  [["dune", "dunes", "desert", "sand", "camp", "camping", "طعس", "كثبان", "صحراء", "بر", "البر", "رمل", "مخيم", "تخييم"], [{ kind: "landmark" }, { kind: "camp" }, { kind: "viewpoint" }]],
  [["photo", "photos", "view", "viewpoint", "sunset", "sunrise", "تصوير", "صور", "منظر", "غروب", "شروق"], [{ kind: "viewpoint" }, { kind: "landmark" }]],
  [["town", "city", "village", "مدينة", "قرية", "بلدة"], [{ kind: "town" }]],
];

const NEAR = ["near", "nearby", "nearest", "close", "around", "me", "قريب", "قريبة", "أقرب", "اقرب", "جنبي", "حولي", "مني", "عندي"];
const OPEN = ["open", "now", "مفتوح", "مفتوحة", "فاتح", "الآن", "الان", "هسه", "هسي", "حاليا"];
const STOP = ["a", "an", "the", "in", "at", "to", "for", "of", "where", "is", "find", "show", "best", "good", "please", "i", "want",
  "في", "من", "الى", "إلى", "على", "وين", "أين", "اين", "ابغى", "أبغى", "أبي", "ابي", "أريد", "اريد", "عايز", "دلني", "لي", "ال"];

export type ParsedQuery = { cats: PoiCat[]; kinds: string[]; near: boolean; open: boolean; words: string[] };

const norm = (s: string) =>
  s.toLowerCase().normalize("NFKC").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ً-ْ]/g, "");
const toks = (s: string) => norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const has = (list: string[], w: string) => list.some((x) => norm(x) === w || (w.startsWith("ال") && norm(x) === w.slice(2)));

export function parseQuery(...texts: string[]): ParsedQuery {
  const cats = new Set<PoiCat>(), kinds = new Set<string>(), words = new Set<string>();
  let near = false, open = false;
  // With an English translation, leftover words come from it only: an untranslated word ("ریستوران") must not hide results.
  const fromEn = texts.length > 1 && texts[1].trim() !== "";
  for (const [i, text] of texts.entries()) for (const w of toks(text)) {
    const hit = SYNONYMS.find(([list]) => has(list, w) || (w.length > 3 && w.endsWith("s") && has(list, w.slice(0, -1))));
    if (hit) for (const t of hit[1]) { if (t.cat) cats.add(t.cat); if (t.kind) kinds.add(t.kind); }
    else if (has(NEAR, w)) near = true;
    else if (has(OPEN, w)) open = true;
    else if (!has(STOP, w) && w.length > 1 && !(fromEn && i === 0)) words.add(w);
  }
  return { cats: [...cats], kinds: [...kinds], near, open, words: [...words] };
}

/** True when the text contains one of the leftover words (names like "Liwa", "Moreeb"). */
export function textMatches(text: string, words: string[]) {
  const t = norm(text);
  return words.some((w) => t.includes(w));
}

export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, d = (x: number) => Math.sin((x * r) / 2) ** 2;
  const h = d(b.lat - a.lat) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * d(b.lng - a.lng);
  return 12742 * Math.asin(Math.sqrt(h));
}
