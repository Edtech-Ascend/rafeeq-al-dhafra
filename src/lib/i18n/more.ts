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

// Machine-assisted translations of the UI. Missing strings fall back to English.
// Arabic and English must be checked by a person before launch.
export const more: Partial<Record<Lang, PartialMessages>> = { hi, ur, bn, ml, ta, tl, fa, ru, zh, fr, de, es, tr };
