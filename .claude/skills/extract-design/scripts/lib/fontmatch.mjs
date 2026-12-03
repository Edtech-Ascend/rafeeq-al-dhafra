import { writeFileSync } from "node:fs";

// Picks a free stand-in for a paid font by measuring, not by name. On the site's own page (where the
// real font is loaded) it draws a test line in each weight the site uses and measures its width, its
// x-height and how much ink it lays down. Then it loads open-licence candidates from Google Fonts and
// measures them the same way, weight by weight. The closest family wins, with a weight map (Söhne 300
// often reads like another family's 400).
const TEXT = "Hamburgefonstiv 0123 Quick Wax";
const SIZE = 64;

const CANDIDATES = {
  sans: ["Inter", "Inter Tight", "Geist", "Hanken Grotesk", "Figtree", "DM Sans", "Manrope", "Plus Jakarta Sans", "Work Sans", "Instrument Sans", "Public Sans", "IBM Plex Sans", "Schibsted Grotesk", "Albert Sans", "Archivo", "Space Grotesk", "Onest", "Host Grotesk"],
  serif: ["Source Serif 4", "Newsreader", "Fraunces", "Lora", "Literata", "EB Garamond", "Instrument Serif", "Playfair Display", "Libre Baskerville", "Crimson Pro", "Spectral", "Gelasio"],
  mono: ["JetBrains Mono", "IBM Plex Mono", "Geist Mono", "Fira Code", "Source Code Pro", "Roboto Mono", "DM Mono", "Space Mono", "Red Hat Mono", "Martian Mono", "Inconsolata"],
};
const WEIGHTS = [300, 400, 500, 600, 700];

/** Runs in a page: width, x-height and ink density of the test line in one family and weight. */
function measureInPage({ family, weight, text, size }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = Math.ceil(size * 1.6);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.font = `${weight} ${size}px "${family}"`;
  const width = ctx.measureText(text).width;
  const xh = ctx.measureText("x").actualBoundingBoxAscent;
  const cap = ctx.measureText("H").actualBoundingBoxAscent;
  ctx.fillStyle = "#000";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, 4, Math.round(size * 1.2));
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let ink = 0;
  for (let i = 3; i < data.length; i += 4) ink += data[i] / 255;
  // Stroke weight: the thickness of the H's left stem, a quarter of the way up (below the crossbar),
  // relative to the size. Ink per area alone mixes weight up with how wide the letters are.
  const big = 240;
  const h = document.createElement("canvas");
  h.width = big * 1.5;
  h.height = big * 1.3;
  const hc = h.getContext("2d", { willReadFrequently: true });
  hc.font = `${weight} ${big}px "${family}"`;
  hc.fillStyle = "#000";
  hc.textBaseline = "alphabetic";
  const base = Math.round(big * 1.1);
  hc.fillText("H", 20, base);
  const capH = hc.measureText("H").actualBoundingBoxAscent;
  const row = hc.getImageData(0, Math.round(base - capH * 0.25), h.width, 1).data;
  let stem = 0, run = 0;
  for (let i = 0; i < h.width; i++) {
    const a = row[i * 4 + 3] / 255;
    if (a > 0.05) run += a;
    else if (run) { stem = run; break; }
  }
  return { width, xh, cap, stem: stem / big, density: ink / (width * size), loaded: document.fonts.check(`${weight} ${size}px "${family}"`) };
}

/** Runs in a page: a line of text in a family and weight, as a PNG data URL (for the comparison sheet). */
function lineImage({ family, weight, text, label }) {
  const c = document.createElement("canvas");
  c.width = 1500;
  c.height = 84;
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#777";
  x.font = "15px system-ui, sans-serif";
  x.fillText(label, 12, 46);
  x.fillStyle = "#111";
  x.font = `${weight} 44px "${family}"`;
  x.fillText(text, 250, 56);
  return c.toDataURL("image/png");
}

const SAMPLE = "Design that measures up, every pixel 0123";

/** The real font's metrics, measured on the site's own page, plus a picture of it for the comparison sheet. */
export async function measureOriginals(page, fonts) {
  const out = [];
  for (const font of fonts) {
    for (const weight of font.weights) {
      const m = await page.evaluate(measureInPage, { family: font.family, weight, text: TEXT, size: SIZE }).catch(() => null);
      if (m?.loaded) out.push({ family: font.family, generic: font.generic, weight: +weight, ...m });
    }
    const main = font.weights[0];
    const image = await page.evaluate(lineImage, { family: font.family, weight: main, text: SAMPLE, label: `${font.family} ${main} (the site)` }).catch(() => null);
    const first = out.find((o) => o.family === font.family && String(o.weight) === String(main));
    if (first && image) first.image = image;
  }
  return out;
}

/**
 * One sheet per paid family: the real font on top, then the best free matches at their matched weights,
 * so a person (or the agent) can judge the character that numbers miss.
 */
export async function comparisonSheet(context, ua, original, matches, file) {
  if (!original?.image || !matches?.length) return null;
  const page = await context.newPage();
  try {
    const css = (await Promise.all(matches.map((m) => googleCss(m.family, ua)))).filter(Boolean).join("\n");
    await page.setContent(`<!doctype html><style>${css}</style><body style="margin:0">${matches.map((m) => `<span style="font:${m.weights[original.weight] ?? 400} 20px '${m.family}'">x</span>`).join("")}</body>`);
    await page.evaluate(async (list) => {
      await Promise.allSettled(list.map(([family, weight]) => document.fonts.load(`${weight} 44px "${family}"`)));
      await document.fonts.ready;
    }, matches.map((m) => [m.family, m.weights[original.weight] ?? 400]));
    // Every row drawn on one canvas in the page (the original arrives as an image), saved from its PNG.
    const png = await page.evaluate(async ({ image, rows, text }) => {
      const c = document.createElement("canvas");
      c.width = 1500;
      c.height = 84 * (rows.length + 1);
      const x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
      const img = new Image();
      img.src = image;
      await img.decode();
      x.drawImage(img, 0, 0);
      rows.forEach(([family, weight], i) => {
        const y = 84 * (i + 1);
        x.fillStyle = "#777";
        x.font = "15px system-ui, sans-serif";
        x.fillText(`${family} ${weight}`, 12, y + 46);
        x.fillStyle = "#111";
        x.font = `${weight} 44px "${family}"`;
        x.fillText(text, 250, y + 56);
      });
      return c.toDataURL("image/png");
    }, { image: original.image, rows: matches.map((m) => [m.family, m.weights[original.weight] ?? 400]), text: SAMPLE });
    writeFileSync(file, Buffer.from(png.split(",")[1], "base64"));
    return file;
  } catch {
    return null;
  } finally {
    await page.close().catch(() => {});
  }
}

async function googleCss(family, ua) {
  for (const spec of [`:wght@${WEIGHTS.join(";")}`, ":wght@400;700", ""]) {
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}${spec}&display=block`;
    try {
      const response = await fetch(url, { headers: { "user-agent": ua }, signal: AbortSignal.timeout(8000) });
      if (response.ok) return await response.text();
    } catch { /* offline or blocked */ }
  }
  return null;
}

/** Loads the candidates for each generic family in a blank page and measures every weight. */
export async function measureCandidates(context, generics, ua, extra = []) {
  const page = await context.newPage();
  const results = [];
  try {
    const families = [...new Set([...generics.flatMap((g) => CANDIDATES[g] ?? []), ...extra])];
    const css = (await Promise.all(families.map(async (family) => [family, await googleCss(family, ua)]))).filter(([, text]) => text);
    if (!css.length) return { results, offline: true };
    await page.setContent(`<!doctype html><style>${css.map(([, text]) => text).join("\n")}</style><body>${css.map(([family]) => WEIGHTS.map((w) => `<span style="font:${w} 16px '${family}'">${TEXT}</span>`).join("")).join("")}</body>`);
    await page.evaluate(async ({ families, weights, size }) => {
      await Promise.allSettled(families.flatMap((family) => weights.map((w) => document.fonts.load(`${w} ${size}px "${family}"`))));
      await document.fonts.ready;
    }, { families: css.map(([family]) => family), weights: WEIGHTS, size: SIZE });
    for (const [family] of css) {
      for (const weight of WEIGHTS) {
        const m = await page.evaluate(measureInPage, { family, weight, text: TEXT, size: SIZE }).catch(() => null);
        if (m?.loaded) results.push({ family, weight, ...m });
      }
    }
    return { results, offline: false };
  } finally {
    await page.close().catch(() => {});
  }
}

const generic = (family, generics) => generics[family] ?? "sans";

/**
 * For each original family: candidates ranked by how close they are across all its weights, each with
 * its best weight per original weight. Error = width + 1.2 × stem thickness + 0.8 × x-height, as ratios.
 */
export function rankMatches(originals, candidates, generics) {
  const byFamily = new Map();
  for (const o of originals) (byFamily.get(o.family) ?? byFamily.set(o.family, []).get(o.family)).push(o);
  const out = {};
  for (const [family, weights] of byFamily) {
    const pool = candidates.filter((c) => (CANDIDATES[generic(family, generics)] ?? []).includes(c.family) || !Object.values(CANDIDATES).flat().includes(c.family));
    const families = [...new Set(pool.map((c) => c.family))];
    const ranked = families.map((candidate) => {
      const options = pool.filter((c) => c.family === candidate);
      let total = 0;
      const map = {};
      const detail = {};
      for (const o of weights) {
        const scored = options.map((c) => {
          const width = c.width / o.width, stem = o.stem ? c.stem / o.stem : c.density / o.density, xh = c.xh / o.xh;
          return { weight: c.weight, error: Math.abs(width - 1) + 1.2 * Math.abs(stem - 1) + 0.8 * Math.abs(xh - 1), width, density: stem, xh };
        }).sort((a, b) => a.error - b.error);
        const best = scored[0];
        if (!best) { total += 9; continue; }
        total += best.error;
        map[o.weight] = best.weight;
        detail[o.weight] = { width: Math.round(best.width * 100), weight: Math.round(best.density * 100), xHeight: Math.round(best.xh * 100) };
      }
      return { family: candidate, error: Math.round((total / weights.length) * 1000) / 1000, weights: map, detail };
    }).sort((a, b) => a.error - b.error);
    out[family] = ranked.slice(0, 4);
  }
  return out;
}

export const FONT_CANDIDATES = CANDIDATES;
