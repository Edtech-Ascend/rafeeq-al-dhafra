import { ar } from "./ar";
import { en, type Messages, type PartialMessages } from "./en";
import type { Lang } from "./languages";

// Languages other than ar/en are added in ./more; missing keys fall back to English.
import { more } from "./more";

const partials: Partial<Record<Lang, PartialMessages>> = { ar, ...more };

function merge<T extends object>(base: T, over: object | undefined): T {
  if (!over) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    const b = (base as Record<string, unknown>)[k];
    out[k] = typeof v === "object" && v && typeof b === "object" ? merge(b as object, v) : v;
  }
  return out as T;
}

const cache = new Map<Lang, Messages>();

export function getMessages(lang: Lang): Messages {
  let m = cache.get(lang);
  if (!m) {
    m = lang === "en" ? en : merge(en, partials[lang]);
    cache.set(lang, m);
  }
  return m;
}

/** Replace {name} placeholders. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in vars ? String(vars[key]) : all,
  );
}

export type { Messages };
