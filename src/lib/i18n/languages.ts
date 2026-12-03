export const LANGUAGES = [
  { code: "ar", name: "العربية", english: "Arabic", flag: "🇦🇪", dir: "rtl" },
  { code: "en", name: "English", english: "English", flag: "🇬🇧", dir: "ltr" },
  { code: "hi", name: "हिन्दी", english: "Hindi", flag: "🇮🇳", dir: "ltr" },
  { code: "ur", name: "اردو", english: "Urdu", flag: "🇵🇰", dir: "rtl" },
  { code: "bn", name: "বাংলা", english: "Bengali", flag: "🇧🇩", dir: "ltr" },
  { code: "ml", name: "മലയാളം", english: "Malayalam", flag: "🇮🇳", dir: "ltr" },
  { code: "ta", name: "தமிழ்", english: "Tamil", flag: "🇮🇳", dir: "ltr" },
  { code: "tl", name: "Tagalog", english: "Tagalog", flag: "🇵🇭", dir: "ltr" },
  { code: "fa", name: "فارسی", english: "Persian", flag: "🇮🇷", dir: "rtl" },
  { code: "ru", name: "Русский", english: "Russian", flag: "🇷🇺", dir: "ltr" },
  { code: "zh", name: "简体中文", english: "Chinese (Simplified)", flag: "🇨🇳", dir: "ltr" },
  { code: "fr", name: "Français", english: "French", flag: "🇫🇷", dir: "ltr" },
  { code: "de", name: "Deutsch", english: "German", flag: "🇩🇪", dir: "ltr" },
  { code: "es", name: "Español", english: "Spanish", flag: "🇪🇸", dir: "ltr" },
  { code: "tr", name: "Türkçe", english: "Turkish", flag: "🇹🇷", dir: "ltr" },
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
