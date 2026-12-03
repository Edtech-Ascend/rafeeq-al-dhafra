// UAE emergency numbers, from the UAE Government portal:
// https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies (checked 3 Dec 2026)
export const SITUATIONS = ["hurt", "fireCase", "crime", "accident", "lost", "sea", "power", "abuse", "report"] as const;
export type Situation = (typeof SITUATIONS)[number];

export const SITUATION_ICON: Record<Situation, string> = {
  hurt: "🚑", fireCase: "🔥", crime: "🚓", accident: "💥", lost: "🏜️", sea: "🌊", power: "⚡", abuse: "🛡️", report: "📝",
};

/** First number is the one to call; the rest are backups. */
export const SITUATION_NUMBERS: Record<Situation, { n: string; who: string }[]> = {
  hurt: [{ n: "998", who: "Ambulance" }],
  fireCase: [{ n: "997", who: "Civil Defence" }],
  crime: [{ n: "999", who: "Police" }],
  accident: [{ n: "999", who: "Police" }, { n: "998", who: "Ambulance" }],
  lost: [{ n: "995", who: "Search and Rescue" }, { n: "999", who: "Police" }],
  sea: [{ n: "996", who: "Coastguard" }, { n: "999", who: "Police" }],
  power: [{ n: "8002332", who: "Abu Dhabi Distribution Company" }],
  abuse: [{ n: "116111", who: "Ministry of Interior hotline" }, { n: "999", who: "Police" }],
  report: [{ n: "8002626", who: "Abu Dhabi Police Aman" }],
};

export const QUICK_NUMBERS = [
  { n: "999", key: "police" },
  { n: "998", key: "ambulance" },
  { n: "997", key: "fire" },
] as const;
