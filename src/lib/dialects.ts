/**
 * Where a person comes from, so Arabic reaches them in their own dialect.
 * The local Jais model writes the dialect; the free translator only knows Modern Standard Arabic.
 */
export const COUNTRIES = {
  ae: { ar: "الإمارات", en: "UAE", dialect: "Emirati" },
  sa: { ar: "السعودية", en: "Saudi Arabia", dialect: "Saudi (Najdi/Hijazi)" },
  kw: { ar: "الكويت", en: "Kuwait", dialect: "Kuwaiti" },
  qa: { ar: "قطر", en: "Qatar", dialect: "Qatari" },
  bh: { ar: "البحرين", en: "Bahrain", dialect: "Bahraini" },
  om: { ar: "عُمان", en: "Oman", dialect: "Omani" },
  ye: { ar: "اليمن", en: "Yemen", dialect: "Yemeni" },
  iq: { ar: "العراق", en: "Iraq", dialect: "Iraqi" },
  jo: { ar: "الأردن", en: "Jordan", dialect: "Jordanian" },
  ps: { ar: "فلسطين", en: "Palestine", dialect: "Palestinian" },
  sy: { ar: "سوريا", en: "Syria", dialect: "Syrian" },
  lb: { ar: "لبنان", en: "Lebanon", dialect: "Lebanese" },
  eg: { ar: "مصر", en: "Egypt", dialect: "Egyptian" },
  sd: { ar: "السودان", en: "Sudan", dialect: "Sudanese" },
  ly: { ar: "ليبيا", en: "Libya", dialect: "Libyan" },
  tn: { ar: "تونس", en: "Tunisia", dialect: "Tunisian" },
  dz: { ar: "الجزائر", en: "Algeria", dialect: "Algerian" },
  ma: { ar: "المغرب", en: "Morocco", dialect: "Moroccan" },
} as const;

export type Country = keyof typeof COUNTRIES;

export function isCountry(c: unknown): c is Country {
  return typeof c === "string" && Object.hasOwn(COUNTRIES, c);
}

/** The dialect to write Arabic in for this reader, or "" for plain Modern Standard Arabic. */
export function dialectOf(country: string | null | undefined): string {
  return isCountry(country) ? COUNTRIES[country].dialect : "";
}
