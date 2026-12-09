import type { PartialMessages } from "./en";
import type { Lang } from "./languages";
import { bn } from "./langs/bn";
import { de } from "./langs/de";
import { es } from "./langs/es";
import { fa } from "./langs/fa";
import { fr } from "./langs/fr";
import { hi } from "./langs/hi";
import { ml } from "./langs/ml";
import { ru } from "./langs/ru";
import { ta } from "./langs/ta";
import { tl } from "./langs/tl";
import { tr } from "./langs/tr";
import { ur } from "./langs/ur";
import { zh } from "./langs/zh";
import fBn from "./fill/bn.json";
import fDe from "./fill/de.json";
import fEs from "./fill/es.json";
import fFa from "./fill/fa.json";
import fFr from "./fill/fr.json";
import fHi from "./fill/hi.json";
import fMl from "./fill/ml.json";
import fRu from "./fill/ru.json";
import fTa from "./fill/ta.json";
import fTl from "./fill/tl.json";
import fTr from "./fill/tr.json";
import fUr from "./fill/ur.json";
import fZh from "./fill/zh.json";

// fill/<lang>.json: flat "section.key" strings for keys the hand-written files above do not have yet.
function withFill(base: PartialMessages, flat: Record<string, string>): PartialMessages {
  const out: Record<string, Record<string, string>> = {};
  for (const [sec, v] of Object.entries(base)) out[sec] = { ...(v as Record<string, string>) };
  for (const [path, text] of Object.entries(flat)) {
    const [sec, key] = path.split(".");
    if (!(sec in out)) out[sec] = {};
    if (!(key in out[sec])) out[sec][key] = text;
  }
  return out as PartialMessages;
}

// Translations of the UI. Any string still missing falls back to English.
// Arabic and English must be checked by a person before launch.
export const more: Partial<Record<Lang, PartialMessages>> = {
  hi: withFill(hi, fHi), ur: withFill(ur, fUr), bn: withFill(bn, fBn), ml: withFill(ml, fMl), ta: withFill(ta, fTa),
  tl: withFill(tl, fTl), fa: withFill(fa, fFa), ru: withFill(ru, fRu), zh: withFill(zh, fZh), fr: withFill(fr, fFr),
  de: withFill(de, fDe), es: withFill(es, fEs), tr: withFill(tr, fTr),
};
