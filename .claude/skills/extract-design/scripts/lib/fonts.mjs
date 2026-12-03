// Font licences, roughly: which families are free to use (open licences, mostly on Google Fonts), and a
// free stand-in for common paid ones. The stand-in is a starting point for a human to judge, not a
// match: references/fonts.md says how to choose, and DESIGN.md records the decision.

// Free (SIL Open Font License or similar) and on Google Fonts, so the preview can load them.
const GOOGLE = [
  "Inter", "Inter Tight", "Geist", "Geist Mono", "Roboto", "Roboto Flex", "Roboto Mono", "Roboto Serif", "Open Sans", "Lato", "Montserrat",
  "Poppins", "Source Sans 3", "Source Serif 4", "Source Code Pro", "Nunito", "Nunito Sans", "Work Sans", "DM Sans", "DM Serif Display",
  "DM Mono", "Manrope", "Plus Jakarta Sans", "IBM Plex Sans", "IBM Plex Serif", "IBM Plex Mono", "JetBrains Mono", "Fira Sans", "Fira Code",
  "Fira Mono", "Space Grotesk", "Space Mono", "Figtree", "Outfit", "Sora", "Lexend", "Rubik", "Karla", "Barlow", "Archivo", "Public Sans",
  "Instrument Sans", "Instrument Serif", "Fraunces", "Playfair Display", "Lora", "Merriweather", "Newsreader", "Libre Baskerville",
  "EB Garamond", "Cormorant", "Cormorant Garamond", "Raleway", "Mulish", "Noto Sans", "Noto Serif", "Ubuntu", "Oswald", "PT Sans", "PT Serif",
  "Quicksand", "Josefin Sans", "Jost", "Red Hat Display", "Red Hat Text", "Red Hat Mono", "Onest", "Bricolage Grotesque", "Hanken Grotesk",
  "Schibsted Grotesk", "Albert Sans", "Urbanist", "Be Vietnam Pro", "Commissioner", "Epilogue", "Syne", "Unbounded", "Familjen Grotesk",
  "Gelasio", "Literata", "Crimson Pro", "Spectral", "Bitter", "Libre Franklin", "Heebo", "Assistant", "Cabin", "Hind", "Mukta", "Overpass",
  "Atkinson Hyperlegible", "Martian Mono", "Azeret Mono", "Anonymous Pro", "Inconsolata", "Ubuntu Mono", "Chivo", "Chivo Mono", "Golos Text",
  "Wix Madefor Display", "Wix Madefor Text", "Radio Canada", "Reddit Sans", "Funnel Sans", "Funnel Display", "Host Grotesk", "Mona Sans", "Hubot Sans",
];

// Paid families seen on well-known sites → a free stand-in with a similar build. Judge it by eye.
const STAND_INS = [
  [/s[öo]hne\s*mono/i, "JetBrains Mono"], [/s[öo]hne\s*breit/i, "Archivo"], [/s[öo]hne/i, "Inter"],
  [/graphik/i, "Inter"], [/circular/i, "Figtree"], [/gt\s*america\s*mono/i, "IBM Plex Mono"], [/gt\s*america/i, "Inter Tight"],
  [/gt\s*walsheim/i, "DM Sans"], [/gt\s*super/i, "Fraunces"], [/gt\s*sectra/i, "Fraunces"], [/gt\s*alpina/i, "Newsreader"],
  [/gt\s*flexa/i, "Archivo"], [/gt\s*maru/i, "Nunito"], [/helvetica\s*now/i, "Inter"], [/neue\s*haas/i, "Inter"], [/suisse\s*int/i, "Inter"],
  [/suisse\s*works/i, "Newsreader"], [/suisse\s*mono/i, "JetBrains Mono"], [/abc\s*diatype\s*mono/i, "JetBrains Mono"], [/diatype/i, "Inter"],
  [/abc\s*favorit/i, "Space Grotesk"], [/abc\s*monument/i, "Archivo"], [/untitled\s*sans/i, "Inter"], [/untitled\s*serif/i, "Source Serif 4"],
  [/founders\s*grotesk/i, "Inter Tight"], [/national\s*2/i, "Inter Tight"], [/aeonik/i, "Manrope"], [/basier/i, "Manrope"], [/brown/i, "DM Sans"],
  [/proxima\s*nova/i, "Figtree"], [/avenir/i, "Nunito Sans"], [/futura/i, "Jost"], [/gotham/i, "Montserrat"], [/sf\s*pro\s*rounded/i, "Nunito"],
  [/sf\s*mono/i, "JetBrains Mono"], [/sf\s*pro|san\s*francisco/i, "Inter"], [/tiempos/i, "Newsreader"], [/canela/i, "Cormorant Garamond"],
  [/publico/i, "Source Serif 4"], [/lyon/i, "Source Serif 4"], [/freight/i, "Libre Baskerville"], [/domaine/i, "Playfair Display"],
  [/neue\s*montreal/i, "Inter"], [/pp\s*mori/i, "Hanken Grotesk"], [/pp\s*editorial/i, "Instrument Serif"], [/pp\s*neue\s*machina/i, "Space Grotesk"],
  [/whyte/i, "Instrument Sans"], [/haffer/i, "Inter"], [/matter/i, "Figtree"], [/styrene/i, "Space Grotesk"], [/tiempos\s*text/i, "Newsreader"],
  [/berkeley\s*mono/i, "JetBrains Mono"], [/operator\s*mono/i, "IBM Plex Mono"], [/apercu/i, "Work Sans"], [/calibre/i, "Inter"],
  [/maison\s*neue/i, "Inter"], [/euclid/i, "Plus Jakarta Sans"], [/gilroy/i, "Urbanist"], [/sharp\s*grotesk/i, "Archivo"], [/messina/i, "Inter"],
];

const squash = (name) => name.toLowerCase().replace(/["'\s_-]/g, "");
const SUFFIX = /(variable|var|vf|webfont|web|std|regular|font|sans|text|display)$/;

/** The open-licence family this name refers to, if any ("InterVariable" → "Inter", "SourceCodePro" → "Source Code Pro"). */
export function googleFamily(name) {
  let n = squash(name);
  for (let i = 0; i < 3 && n; i++) {
    const hit = GOOGLE.find((family) => squash(family) === n);
    if (hit) return hit;
    const next = n.replace(SUFFIX, "");
    if (next === n) break;
    n = next;
  }
  return null;
}

const SYSTEM = /^(-apple-system|blinkmacsystemfont|system-ui|ui-sans-serif|ui-serif|ui-monospace|segoe ui|helvetica|helvetica neue|arial|georgia|times|times new roman|menlo|monaco|consolas|courier|courier new|sfmono-regular|sans-serif|serif|monospace)$/i;

/** Fonts the operating system supplies (free to use, but different on every system). */
export function isSystemFont(name) {
  return SYSTEM.test(name.replace(/["']/g, "").trim());
}

export function genericOf(stack = "") {
  const s = stack.toLowerCase();
  if (/monospace|ui-monospace|mono\b/.test(s)) return "mono";
  if (/(^|,)\s*serif\s*(,|$)|ui-serif|georgia|times/.test(s) && !/sans-serif/.test(s)) return "serif";
  return "sans";
}

const DEFAULT_STAND_IN = { sans: "Inter", serif: "Source Serif 4", mono: "JetBrains Mono" };
const GENERIC_TAIL = { sans: "ui-sans-serif, system-ui, sans-serif", serif: "ui-serif, Georgia, serif", mono: "ui-monospace, SFMono-Regular, Menlo, monospace" };

/**
 * How to set a measured family in your project: the free family itself, or the paid one first (it shows
 * where it's installed or licensed) with a free stand-in after it.
 */
export function fontPlan(family, stack, measured) {
  const generic = genericOf(stack);
  const google = googleFamily(family);
  const system = isSystemFont(family);
  if (google) return { family, generic, free: true, load: google, standIn: null, stack: `"${family}", "${google}", ${GENERIC_TAIL[generic]}`, note: `${google} is free (open licence).` };
  if (system) return { family, generic, free: true, load: null, standIn: null, stack: measured || `${family}, ${GENERIC_TAIL[generic]}`, note: "A system font: free, but it looks different on each operating system." };
  const standIn = STAND_INS.find(([pattern]) => pattern.test(family))?.[1] ?? DEFAULT_STAND_IN[generic];
  return {
    family, generic, free: measured === "free" ? true : false, load: standIn, standIn,
    stack: `"${family}", "${standIn}", ${GENERIC_TAIL[generic]}`,
    note: `${family} is probably a paid font: buy a licence to use it, or use the free ${standIn} (already second in the stack).`,
  };
}

/** A stack for a family: the family, then the generic fallbacks for its kind. */
export function stackFor(family, generic) {
  return `"${family}", ${GENERIC_TAIL[generic] ?? GENERIC_TAIL.sans}`;
}

/** A Google Fonts stylesheet URL for the families to load (weights 300–800, so every role renders). */
export function googleFontsUrl(families) {
  const unique = [...new Set(families.filter(Boolean))];
  if (!unique.length) return null;
  const params = unique.map((family) => `family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@300;400;500;600;700;800`).join("&");
  return `https://fonts.googleapis.com/css2?${params}&display=swap`;
}
