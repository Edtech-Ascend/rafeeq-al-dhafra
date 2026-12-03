// Colour maths for the extractor: hex parsing, OKLab/OKLCH (Björn Ottosson's matrices), perceptual
// distance, WCAG contrast, compositing over a background, and names like "blue-600" or "neutral-100".

export function parseHex(hex) {
  const h = hex.replace("#", "");
  const full = h.length <= 4 ? h.split("").map((c) => c + c).join("") : h;
  const n = (i) => parseInt(full.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: full.length >= 8 ? n(6) / 255 : 1 };
}

const hex2 = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
export function toHex({ r, g, b, a = 1 }) {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 0.995 ? hex2(a * 255) : ""}`;
}

const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const gam = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** A computed colour string ("rgb(…)", "rgba(…)", "#…") → hex; anything else (or invisible) → null. */
export function cssToHex(value) {
  if (!value) return null;
  value = value.trim();
  if (value.startsWith("#")) {
    const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/i.exec(value);
    return (short ? `#${short.slice(1).filter(Boolean).map((c) => c + c).join("")}` : value).toLowerCase();
  }
  const alpha = (raw) => (raw === undefined ? 1 : raw.endsWith("%") ? parseFloat(raw) / 100 : +raw);
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
  if (m) { const a = alpha(m[4]); return a < 0.01 ? null : toHex({ r: +m[1], g: +m[2], b: +m[3], a }); }
  const h = /^hsla?\(\s*([\d.]+)(?:deg)?[,\s]+([\d.]+)%[,\s]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(value);
  if (!h) return null;
  const a = alpha(h[4]);
  if (a < 0.01) return null;
  const [hue, s, l] = [+h[1] % 360, +h[2] / 100, +h[3] / 100];
  const k = (n) => (n + hue / 30) % 12;
  const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return toHex({ r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a });
}

export function oklab({ r, g, b }) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

export function fromOklab({ L, a, b }) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return {
    r: gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

export function oklch(rgb) {
  const { L, a, b } = oklab(rgb);
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}

/** Perceptual distance in OKLab (about 0.02 is the smallest difference most people notice). */
export function distance(hexA, hexB) {
  const A = parseHex(hexA), B = parseHex(hexB);
  const x = oklab(A), y = oklab(B);
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b) + Math.abs(A.a - B.a) * 0.5;
}

/** A translucent colour painted over an opaque background. */
export function over(hex, bgHex) {
  const c = parseHex(hex), bg = parseHex(bgHex);
  return toHex({ r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a) });
}

export function luminance(hex) {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio, from 1 to 21. Translucent foregrounds are composited first. */
export function contrast(fgHex, bgHex) {
  const fg = parseHex(fgHex).a < 1 ? over(fgHex, bgHex) : fgHex;
  const [a, b] = [luminance(fg), luminance(bgHex)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

export function isNeutral(hex) {
  return oklch(parseHex(hex)).C < 0.03;
}

const FAMILIES = [
  [40, "red"], [75, "orange"], [115, "yellow"], [135, "lime"], [165, "green"], [195, "teal"], [225, "cyan"],
  [265, "blue"], [285, "indigo"], [305, "violet"], [330, "purple"], [355, "pink"], [361, "red"],
];
const STEPS = [[0.97, 50], [0.93, 100], [0.88, 200], [0.81, 300], [0.72, 400], [0.63, 500], [0.54, 600], [0.46, 700], [0.38, 800], [0.29, 900], [0, 950]];

// Tinted greys, named as Radix Colors names them: slate is a blue-grey, sand a warm grey, and so on.
const GREYS = [[20, "mauve"], [100, "sand"], [140, "olive"], [200, "sage"], [290, "slate"], [361, "mauve"]];

export function hueFamily(hex) {
  const { C, h } = oklch(parseHex(hex));
  if (C < 0.025) return "neutral";
  if (C < 0.07) return GREYS.find(([max]) => h < max)[1];
  return FAMILIES.find(([max]) => h < max)[1];
}

/** "blue-600", "neutral-50", "black-a10", "white-a60": a readable palette name. */
export function paletteName(hex) {
  const c = parseHex(hex);
  const { L } = oklch(c);
  const family = hueFamily(hex);
  if (c.a < 1) {
    const alpha = `a${Math.round(c.a * 100)}`;
    if (family === "neutral" && L < 0.15) return `black-${alpha}`;
    if (family === "neutral" && L > 0.95) return `white-${alpha}`;
    return `${family}-${STEPS.find(([min]) => L >= min)[1]}-${alpha}`;
  }
  if (family === "neutral" && L >= 0.999) return "white";
  if (family === "neutral" && L <= 0.01) return "black";
  return `${family}-${STEPS.find(([min]) => L >= min)[1]}`;
}

export function describe(hex) {
  const { L, C, h } = oklch(parseHex(hex));
  return `oklch(${(L * 100).toFixed(1)}% ${C.toFixed(3)} ${C < 0.002 ? 0 : h.toFixed(1)})`;
}
