import "server-only";
import { cookies } from "next/headers";
import { getMessages } from "@/lib/i18n";
import { DEFAULT_LANG, dirOf, isLang, LANG_COOKIE, type Lang } from "@/lib/i18n/languages";

/** The visitor's chosen language, or null if they have not chosen yet. */
export async function chosenLang(): Promise<Lang | null> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : null;
}

export async function locale() {
  const lang = (await chosenLang()) ?? DEFAULT_LANG;
  return { lang, dir: dirOf(lang), t: getMessages(lang) };
}
