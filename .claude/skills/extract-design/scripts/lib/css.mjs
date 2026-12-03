// Reads stylesheet text for what computed styles can't show: the custom properties the site defines
// (and where), its breakpoints, its @font-face files, keyframes, registered @property types and how it
// switches to dark mode. A small brace-walking scanner: enough for minified production CSS, no parser
// dependency.

/** Splits CSS into rules: { prelude, body, children? } for blocks, with comments removed. */
function rules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  let i = 0;
  while (i < text.length) {
    let start = i;
    let quote = null;
    let depth = 0;
    // The prelude: up to `{` or `;` at depth 0, outside strings.
    while (i < text.length) {
      const ch = text[i];
      if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = null; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")") depth--;
      else if (depth <= 0 && (ch === "{" || ch === ";" || ch === "}")) break;
      i++;
    }
    const prelude = text.slice(start, i).trim();
    if (i >= text.length) break;
    if (text[i] === ";" || text[i] === "}") { i++; continue; }
    // The block: to the matching `}`.
    i++;
    const bodyStart = i;
    let level = 1;
    quote = null;
    while (i < text.length && level > 0) {
      const ch = text[i];
      if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = null; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "{") level++;
      else if (ch === "}") level--;
      i++;
    }
    out.push({ prelude, body: text.slice(bodyStart, i - 1) });
  }
  return out;
}

/** Declarations in a block body (nested rules are skipped here and walked separately). */
function declarations(body) {
  const out = [];
  let depth = 0, brace = 0, quote = null, start = 0;
  for (let i = 0; i <= body.length; i++) {
    const ch = body[i];
    if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "{") brace++;
    else if (ch === "}") { brace--; if (brace === 0) start = i + 1; }
    else if ((ch === ";" || i === body.length) && depth <= 0 && brace === 0) {
      const part = body.slice(start, i).trim();
      start = i + 1;
      const colon = part.indexOf(":");
      if (colon > 0 && !part.includes("{")) out.push([part.slice(0, colon).trim(), part.slice(colon + 1).trim()]);
    }
  }
  return out;
}

const toPx = (value, unit) => (unit === "px" ? value : value * 16);

/** Breakpoints in a media query: min-/max-width and the range syntax, in px. */
export function mediaWidths(prelude) {
  const found = [];
  for (const m of prelude.matchAll(/\((min|max)-width\s*:\s*([\d.]+)(px|em|rem)\s*\)/gi)) found.push({ kind: m[1].toLowerCase(), px: Math.round(toPx(+m[2], m[3].toLowerCase())) });
  for (const m of prelude.matchAll(/\(\s*width\s*(>=|>|<=|<)\s*([\d.]+)(px|em|rem)\s*\)/gi)) found.push({ kind: m[1].startsWith(">") ? "min" : "max", px: Math.round(toPx(+m[2], m[3].toLowerCase())) });
  for (const m of prelude.matchAll(/\(\s*([\d.]+)(px|em|rem)\s*(<=|<)\s*width/gi)) found.push({ kind: "min", px: Math.round(toPx(+m[1], m[2].toLowerCase())) });
  return found;
}

/**
 * Everything worth knowing from one stylesheet. `context` collects across sheets (pass the same object
 * for every sheet of a site).
 */
export function scanCss(css, sourceUrl, context = emptyCss()) {
  context.sheets.push({ url: sourceUrl, bytes: css.length });
  walk(rules(css), [], sourceUrl, context);
  for (const m of css.matchAll(/var\(\s*(--[\w-]+)/g)) context.varUses[m[1]] = (context.varUses[m[1]] || 0) + 1;
  return context;
}

export function emptyCss() {
  return { sheets: [], vars: {}, varUses: {}, media: {}, widths: {}, fontFaces: [], keyframes: {}, properties: [], darkMedia: 0, darkSelectors: {}, reducedMotion: 0, containerQueries: 0, layers: [] };
}

function walk(list, at, sourceUrl, context) {
  for (const rule of list) {
    const prelude = rule.prelude;
    if (prelude.startsWith("@")) {
      const name = prelude.slice(1).split(/[\s({]/)[0].toLowerCase();
      if (name === "media") {
        context.media[prelude] = (context.media[prelude] || 0) + 1;
        for (const width of mediaWidths(prelude)) {
          const key = `${width.kind}:${width.px}`;
          context.widths[key] = (context.widths[key] || 0) + 1;
        }
        if (/prefers-color-scheme\s*:\s*dark/i.test(prelude)) context.darkMedia++;
        if (/prefers-reduced-motion/i.test(prelude)) context.reducedMotion++;
        walk(rules(rule.body), [...at, prelude], sourceUrl, context);
      } else if (name === "supports" || name === "layer" || name === "scope" || name === "document" || name === "starting-style") {
        if (name === "layer") context.layers.push(prelude.slice(6).trim());
        walk(rules(rule.body), [...at, prelude], sourceUrl, context);
      } else if (name === "container") {
        context.containerQueries++;
        walk(rules(rule.body), [...at, prelude], sourceUrl, context);
      } else if (name === "font-face") {
        const face = Object.fromEntries(declarations(rule.body).map(([k, v]) => [k.toLowerCase(), v]));
        const urls = [...(face.src || "").matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((m) => {
          try { return new URL(m[2], sourceUrl).href; } catch { return m[2]; }
        });
        if (context.fontFaces.length < 200) context.fontFaces.push({
          family: (face["font-family"] || "").replace(/["']/g, "").trim(),
          weight: face["font-weight"] || "400",
          style: face["font-style"] || "normal",
          display: face["font-display"] || null,
          files: urls.slice(0, 3),
          hosts: [...new Set(urls.map((u) => { try { return new URL(u).host; } catch { return ""; } }).filter(Boolean))],
          sheet: sourceUrl,
        });
      } else if (name === "keyframes" || name === "-webkit-keyframes") {
        const keyframe = prelude.split(/\s+/)[1];
        if (keyframe) context.keyframes[keyframe] = (context.keyframes[keyframe] || 0) + 1;
      } else if (name === "property") {
        const decl = Object.fromEntries(declarations(rule.body).map(([k, v]) => [k.toLowerCase(), v]));
        if (context.properties.length < 200) context.properties.push({ name: prelude.split(/\s+/)[1], syntax: decl.syntax || null, initial: decl["initial-value"] || null });
      }
      continue;
    }
    // A style rule: its custom properties, and dark-mode selectors.
    const selector = prelude.replace(/\s+/g, " ").slice(0, 160);
    // Dark mode by class or attribute: .dark, .theme-dark, .hds-mode--dark, [data-theme=dark]…
    const darkClass = (selector.match(/\.[a-z0-9_-]+/gi) ?? []).find((name) => /(^\.|[-_])dark([-_]|$)/i.test(name));
    const darkAttr = selector.match(/\[data-[a-z-]+=["']?dark["']?\]/i)?.[0];
    if (darkClass || darkAttr) context.darkSelectors[darkClass ?? darkAttr] = (context.darkSelectors[darkClass ?? darkAttr] || 0) + 1;
    for (const [prop, value] of declarations(rule.body)) {
      if (!prop.startsWith("--")) continue;
      const entry = context.vars[prop] || (context.vars[prop] = { defs: [] });
      if (entry.defs.length < 6) entry.defs.push({ selector, at: at.join(" ").slice(0, 120) || null, value: value.slice(0, 200) });
    }
    // CSS nesting: nested rules inside this block.
    if (rule.body.includes("{")) walk(rules(rule.body).filter((r) => r.body !== undefined), at, sourceUrl, context);
  }
}

/** Where a font file is served from, and what that says about its licence. */
export function fontSource(hosts) {
  const all = hosts.join(" ");
  if (/fonts\.gstatic\.com|fonts\.googleapis\.com/.test(all)) return { source: "Google Fonts", free: true };
  if (/fonts\.bunny\.net/.test(all)) return { source: "Bunny Fonts (Google Fonts mirror)", free: true };
  if (/use\.typekit\.net|p\.typekit\.net/.test(all)) return { source: "Adobe Fonts", free: false };
  if (/cloud\.typography\.com/.test(all)) return { source: "Hoefler&Co Cloud.typography", free: false };
  if (/fast\.fonts\.net|fonts\.com/.test(all)) return { source: "Monotype Fonts.com", free: false };
  if (/fontawesome|kit\.fontawesome/.test(all)) return { source: "Font Awesome", free: null };
  if (/cdn\.jsdelivr\.net|unpkg\.com|cdnjs/.test(all)) return { source: "Public CDN", free: null };
  return { source: hosts.length ? "Self-hosted" : "Unknown", free: null };
}
