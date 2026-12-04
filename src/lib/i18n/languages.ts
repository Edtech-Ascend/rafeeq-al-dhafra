export const LANGUAGES = [
  { code: "ar", name: "العربية", english: "Arabic", flag: "🇦🇪", country: "ae", dir: "rtl" },
  { code: "en", name: "English", english: "English", flag: "🇬🇧", country: "gb", dir: "ltr" },
  { code: "hi", name: "हिन्दी", english: "Hindi", flag: "🇮🇳", country: "in", dir: "ltr" },
  { code: "ur", name: "اردو", english: "Urdu", flag: "🇵🇰", country: "pk", dir: "rtl" },
  { code: "bn", name: "বাংলা", english: "Bengali", flag: "🇧🇩", country: "bd", dir: "ltr" },
  { code: "ml", name: "മലയാളം", english: "Malayalam", flag: "🇮🇳", country: "in", dir: "ltr" },
  { code: "ta", name: "தமிழ்", english: "Tamil", flag: "🇮🇳", country: "in", dir: "ltr" },
  { code: "tl", name: "Tagalog", english: "Tagalog", flag: "🇵🇭", country: "ph", dir: "ltr" },
  { code: "fa", name: "فارسی", english: "Persian", flag: "🇮🇷", country: "ir", dir: "rtl" },
  { code: "ru", name: "Русский", english: "Russian", flag: "🇷🇺", country: "ru", dir: "ltr" },
  { code: "zh", name: "简体中文", english: "Chinese (Simplified)", flag: "🇨🇳", country: "cn", dir: "ltr" },
  { code: "fr", name: "Français", english: "French", flag: "🇫🇷", country: "fr", dir: "ltr" },
  { code: "de", name: "Deutsch", english: "German", flag: "🇩🇪", country: "de", dir: "ltr" },
  { code: "es", name: "Español", english: "Spanish", flag: "🇪🇸", country: "es", dir: "ltr" },
  { code: "tr", name: "Türkçe", english: "Turkish", flag: "🇹🇷", country: "tr", dir: "ltr" },
] as const;

export type Lang = (typeof LANGUAGES)[number]["code"];
export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "lang";

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && LANGUAGES.some((l) => l.code === value);
}

export function langInfo(code: Lang) {
  return LANGUAGES.find((l) => l.code === code)!;
}

export function dirOf(code: Lang): "rtl" | "ltr" {
  return langInfo(code).dir;
}
