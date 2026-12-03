/*
 * collect.js: measures the design a page actually renders, from inside the page.
 *
 * It walks every visible element, reads the browser's computed styles and adds them up by how much of
 * the page each value covers: background colours by area, text colours and type styles by characters,
 * borders by length. It also records spacing, radii, shadows, motion, layout widths, icons, and the
 * recipes of buttons, inputs, cards, badges and the navigation bar. It returns plain JSON.
 *
 * Run it three ways:
 *   1. extract.mjs runs it in a headless browser on every page it visits (the normal way).
 *   2. Any browser tool that evaluates JavaScript (Playwright MCP, Chrome DevTools MCP, Claude in
 *      Chrome): evaluate this file's function, then call it, e.g. `(<file contents>)({})`.
 *   3. By hand: paste this file into the DevTools console on the page, then run
 *      copy(JSON.stringify(await collectDesign()))   // copies the result to the clipboard
 *
 * Nothing leaves the page. It only reads styles; with `mark` it tags a few elements with data-dx
 * attributes so the crawler can force their :hover and :focus states afterwards.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- called by whatever evaluates this file
async function collectDesign(options = {}) {
  const maxElements = options.maxElements ?? 9000;
  const mark = options.mark !== false;
  const doc = document;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pageW = doc.documentElement.clientWidth || vw;
  const scrollTop = window.scrollY;

  // Finish entrance animations and transitions, so elements are measured in their resting state.
  for (const animation of doc.getAnimations ? doc.getAnimations() : []) {
    try {
      if (animation.effect && animation.effect.getComputedTiming().iterations !== Infinity) animation.finish();
    } catch { /* infinite or detached animations can't finish */ }
  }
  if (doc.fonts && doc.fonts.ready) await Promise.race([doc.fonts.ready, new Promise((done) => setTimeout(done, 3000))]);

  // ——— Helpers ———

  const num = (value) => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  };
  const round = (n, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
  const bump = (map, key, weight = 1) => { map[key] = (map[key] || 0) + weight; };
  const top = (map) => Object.entries(map).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const clean = (text, max = 48) => text.replace(/\s+/g, " ").trim().slice(0, max);

  const canvas = doc.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const colorCache = new Map();
  const RGB = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/;
  const hex2 = (n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");

  /** Any CSS colour → { hex: "#rrggbb" or "#rrggbbaa", wide: the original if it was a wide-gamut colour }, or null when invisible. */
  function color(value) {
    if (!value || value === "transparent" || value === "none" || value === "initial") return null;
    if (colorCache.has(value)) return colorCache.get(value);
    let r, g, b, a;
    const m = RGB.exec(value);
    if (m) {
      r = +m[1]; g = +m[2]; b = +m[3];
      a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : +m[4];
    } else {
      if (!CSS.supports("color", value)) { colorCache.set(value, null); return null; }
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      r = data[0]; g = data[1]; b = data[2]; a = data[3] / 255;
    }
    if (a < 0.01) { colorCache.set(value, null); return null; }
    const hex = `#${hex2(r)}${hex2(g)}${hex2(b)}${a < 0.995 ? hex2(a * 255) : ""}`;
    const out = { hex, wide: !m && /^(color\(|oklch|oklab|lab|lch)/i.test(value) ? value : undefined };
    colorCache.set(value, out);
    return out;
  }

  /** The colours inside a value such as a gradient or a shadow list. */
  function colorsIn(value) {
    const found = value.match(/(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*(\([^()]*\)[^()]*)*\)|#[0-9a-f]{3,8}\b/gi) || [];
    return found.map(color).filter(Boolean);
  }

  const bgCache = new Map();
  /** The opaque background behind an element: the first ancestor (or itself) that paints one. */
  function backdrop(el) {
    const chain = [];
    let node = el;
    while (node && node.nodeType === 1) {
      if (bgCache.has(node)) { const found = bgCache.get(node); chain.forEach((n) => bgCache.set(n, found)); return found; }
      chain.push(node);
      const c = color(getComputedStyle(node).backgroundColor);
      if (c && c.hex.length === 7) { chain.forEach((n) => bgCache.set(n, c.hex)); return c.hex; }
      node = node.parentElement;
    }
    const fallback = "#ffffff";
    chain.forEach((n) => bgCache.set(n, fallback));
    return fallback;
  }

  /** border-radius in px (the largest corner), or "full" for pills and circles. */
  function radiusOf(cs, rect) {
    const corners = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
    let max = 0;
    for (const corner of corners) {
      const first = corner.split(" ")[0];
      const value = first.endsWith("%") ? (parseFloat(first) / 100) * Math.min(rect.width, rect.height) : num(first);
      max = Math.max(max, value);
    }
    if (max <= 0) return 0;
    if (max >= Math.min(rect.width, rect.height) / 2 - 0.5) return "full";
    return round(max, 1);
  }

  function borderOf(cs) {
    const sides = [];
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      const width = num(cs[`border${side}Width`]);
      const style = cs[`border${side}Style`];
      const c = width > 0 && style !== "none" && style !== "hidden" ? color(cs[`border${side}Color`]) : null;
      sides.push(c ? { width: round(width), style, hex: c.hex } : null);
    }
    return sides;
  }

  /** A box-shadow without the invisible layers frameworks pad it with (transparent, or all zero). */
  function shadowOf(value) {
    if (!value || value === "none") return null;
    const layers = value.split(/,(?![^(]*\))/).map((layer) => layer.replace(/\s+/g, " ").trim()).filter((layer) => {
      const c = layer.match(/(rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}/i)?.[0];
      if (c && !color(c)) return false;
      const lengths = layer.replace(c ?? "", "").replace("inset", "").trim().split(/\s+/).map(parseFloat).filter(Number.isFinite);
      return lengths.some((n) => n !== 0);
    });
    return layers.length ? layers.join(", ") : null;
  }

  /**
   * The space around a control's content: its box minus its text and icons (padding plus any spacing on
   * inner elements, like a span with its own padding).
   */
  function innerPad(el, rect) {
    try {
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      const take = (r) => {
        if (r.width <= 0 || r.height <= 0) return;
        left = Math.min(left, r.left); right = Math.max(right, r.right); top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom);
      };
      const range = doc.createRange();
      const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        range.selectNodeContents(node);
        take(range.getBoundingClientRect());
      }
      for (const media of el.querySelectorAll("svg, img")) take(media.getBoundingClientRect());
      if (left === Infinity || right - left >= rect.width) return null;
      return [round((rect.width - (right - left)) / 2, 1), round((rect.height - (bottom - top)) / 2, 1)];
    } catch { return null; }
  }

  function fontOf(cs) {
    const size = num(cs.fontSize);
    const lh = cs.lineHeight === "normal" ? null : round(num(cs.lineHeight) / size, 3);
    const ls = cs.letterSpacing === "normal" ? 0 : round(num(cs.letterSpacing) / size, 3);
    // next/font renames families ("__Suisse_Intl_6d5c28"): recover the real name.
    const family = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim().replace(/^__(.+?)_[0-9a-f]{5,8}$/i, "$1").replace(/_Fallback$/i, "").replace(/_/g, " ");
    return { family, stack: cs.fontFamily, size: round(size, 2), weight: String(num(cs.fontWeight) || cs.fontWeight), lh, ls, transform: cs.textTransform === "none" ? null : cs.textTransform, style: cs.fontStyle === "normal" ? null : cs.fontStyle };
  }

  /**
   * How an icon is really drawn, from its pixels: many sites ship line icons as filled outlines, so
   * fill/stroke attributes mislead. Renders the icon at 96px with its computed paint, then measures ink
   * coverage and the typical thickness of its lines (the median short run of ink, across and down),
   * converted to a 24px grid.
   */
  async function inkOf(svg) {
    try {
      const clone = svg.cloneNode(true);
      const from = svg.querySelectorAll("path,circle,rect,line,polyline,polygon,ellipse");
      const to = clone.querySelectorAll("path,circle,rect,line,polyline,polygon,ellipse");
      if (!from.length || from.length !== to.length) return null;
      from.forEach((shape, i) => {
        const cs = getComputedStyle(shape);
        for (const prop of ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity", "fill-opacity", "stroke-opacity", "fill-rule"]) to[i].setAttribute(prop, cs.getPropertyValue(prop));
      });
      const size = 96;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      clone.setAttribute("width", size);
      clone.setAttribute("height", size);
      clone.removeAttribute("style");
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
      await img.decode();
      const c = doc.createElement("canvas");
      c.width = c.height = size;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, size, size);
      const data = x.getImageData(0, 0, size, size).data;
      // Line thickness from a distance transform (chamfer 3-4, two passes): on a line's centre the
      // distance to the nearest empty pixel is half its width, whatever the line's angle.
      const INF = 1e9;
      const d = new Float64Array(size * size);
      let ink = 0;
      for (let i = 0; i < size * size; i++) { const on = data[i * 4 + 3] > 127; d[i] = on ? INF : 0; if (on) ink++; }
      if (ink < size * size * 0.005) return null;
      const at = (px, py) => (px < 0 || py < 0 || px >= size || py >= size ? 0 : d[py * size + px]);
      for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
        const i = py * size + px;
        if (d[i]) d[i] = Math.min(d[i], at(px - 1, py) + 3, at(px, py - 1) + 3, at(px - 1, py - 1) + 4, at(px + 1, py - 1) + 4);
      }
      for (let py = size - 1; py >= 0; py--) for (let px = size - 1; px >= 0; px--) {
        const i = py * size + px;
        if (d[i]) d[i] = Math.min(d[i], at(px + 1, py) + 3, at(px, py + 1) + 3, at(px + 1, py + 1) + 4, at(px - 1, py + 1) + 4);
      }
      const ridge = [];
      for (let py = 1; py < size - 1; py++) for (let px = 1; px < size - 1; px++) {
        const v = d[py * size + px];
        if (!v) continue;
        let peak = true;
        for (let dy = -1; dy <= 1 && peak; dy++) for (let dx = -1; dx <= 1; dx++) if (at(px + dx, py + dy) > v) { peak = false; break; }
        if (peak) ridge.push(v / 3);
      }
      ridge.sort((a, b) => a - b);
      const half = ridge.length >= 8 ? ridge[Math.floor(ridge.length / 2)] : null;
      const width = half ? Math.max(1, 2 * half - 1) : null;
      return { coverage: round(ink / (size * size), 3), line24: width ? round((width / size) * 24, 2) : null };
    } catch {
      return null;
    }
  }

  // How many of each kind get a data-dx tag: icons for the sheet, buttons, links and fields for :hover/:focus.
  const markLimits = { i: 60, b: 40, l: 20, f: 10 };
  const marked = {};
  function markId(el, prefix) {
    if (!mark || !(prefix in markLimits)) return null;
    marked[prefix] = marked[prefix] || 0;
    if (!el.dataset.dx) {
      if (marked[prefix] >= markLimits[prefix]) return null;
      el.dataset.dx = `${prefix}${marked[prefix]++}`;
    }
    return el.dataset.dx;
  }

  function recipe(el, cs, rect, label) {
    const font = fontOf(cs);
    const border = borderOf(cs);
    const visible = border.filter(Boolean);
    return {
      tag: el.tagName.toLowerCase(),
      label,
      w: round(rect.width, 1),
      h: round(rect.height, 1),
      bg: color(cs.backgroundColor)?.hex ?? null,
      fg: color(cs.color)?.hex ?? null,
      gradient: cs.backgroundImage.includes("gradient(") ? cs.backgroundImage.slice(0, 240) : null,
      border: visible.length ? { width: visible[0].width, style: visible[0].style, hex: visible[0].hex, sides: visible.length } : null,
      radius: radiusOf(cs, rect),
      shadow: shadowOf(cs.boxShadow),
      padding: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map((v) => round(num(v), 1)),
      gap: cs.display.includes("flex") || cs.display.includes("grid") ? round(num(cs.columnGap), 1) : null,
      font: { family: font.family, size: font.size, weight: font.weight, lh: font.lh, ls: font.ls, transform: font.transform },
      backdrop: cs.backdropFilter && cs.backdropFilter !== "none" ? cs.backdropFilter : null,
      transition: cs.transitionDuration && cs.transitionDuration !== "0s" ? `${cs.transitionProperty} ${cs.transitionDuration} ${cs.transitionTimingFunction}`.slice(0, 200) : null,
      parentBg: backdrop(el.parentElement),
      y: round(rect.top + scrollTop),
    };
  }

  // ——— Overlays (cookie banners, modals) are left out: they aren't the site's design ———

  const overlays = new Set();
  const consent = /cookie|consent|gdpr|onetrust|didomi|cmp-|truste|usercentrics|privacy-banner/i;
  for (const [x, y] of [[vw / 2, vh / 2], [vw / 2, vh - 40], [40, vh - 40], [vw - 40, vh - 40]]) {
    for (const el of doc.elementsFromPoint(x, y)) {
      if (el === doc.body || el === doc.documentElement) continue;
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed") continue;
      const r = el.getBoundingClientRect();
      const label = `${el.id} ${typeof el.className === "string" ? el.className : ""} ${el.getAttribute("aria-label") || ""}`;
      if (consent.test(label) || r.width * r.height >= vw * vh * 0.4) overlays.add(el);
    }
  }
  for (const el of doc.querySelectorAll("[id*=cookie i],[class*=cookie i],[id*=consent i],[class*=consent i],[id^=onetrust],[aria-label*=cookie i]")) overlays.add(el);

  // ——— Walk the page ———

  const colors = {};      // "#hex|role" → { hex, role, w, n, wide }
  const texts = {};       // style key → record
  const textColors = {};  // "heading|#hex" (or body, link, button, label, other) → characters
  const pairs = {};       // "fg|bg" → characters
  const spacing = { padding: {}, margin: {}, gap: {} };
  const radii = {};
  const shadows = {};
  const borderWidths = {};
  const borderStyles = {};
  const maxWidths = {};
  const containers = {};
  const gridCols = {};
  const sectionPads = {};
  const transitions = {};
  const transitionProps = {};
  const animations = {};
  const gradients = {};
  const filters = {};
  const sections = [];
  const icons = [];
  const graphics = [];
  const buttons = [];
  const inputs = [];
  const cards = [];
  const badges = [];
  const links = {};
  const canvases = [];
  let images = 0, svgImages = 0, videos = 0, elements = 0, truncated = false;
  let nav = null, footer = null;

  const addColor = (c, role, weight) => {
    if (!c || !(weight > 0)) return;
    const key = `${c.hex}|${role}`;
    const entry = colors[key] || (colors[key] = { hex: c.hex, role, w: 0, n: 0, wide: c.wide });
    entry.w += weight;
    entry.n += 1;
  };

  const skip = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "HEAD", "META", "LINK", "TITLE", "BR", "WBR", "SOURCE", "TRACK", "PARAM", "OPTION"]);
  const styles = new Map();
  const walker = doc.createTreeWalker(doc.body || doc.documentElement, NodeFilter.SHOW_ELEMENT, {
    acceptNode(node) {
      if (skip.has(node.tagName) || overlays.has(node)) return NodeFilter.FILTER_REJECT;
      if (node instanceof SVGElement && !(node instanceof SVGSVGElement)) return NodeFilter.FILTER_REJECT;
      const cs = getComputedStyle(node);
      if (cs.display === "none" || cs.contentVisibility === "hidden" || cs.opacity === "0") return NodeFilter.FILTER_REJECT;
      if (cs.visibility === "hidden" || cs.display === "contents") return NodeFilter.FILTER_SKIP;
      styles.set(node, cs);
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const interactive = (el, tag) => tag === "button" || el.getAttribute("role") === "button" || (tag === "input" && /^(submit|button|reset)$/i.test(el.type)) || (tag === "a" && el.hasAttribute("href")) || tag === "summary";

  let node;
  while ((node = walker.nextNode())) {
    if (elements >= maxElements) { truncated = true; break; }
    const cs = styles.get(node);
    const rect = node.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2 || rect.right <= 0 || rect.left >= pageW) continue;
    elements++;
    const tag = node.tagName.toLowerCase();
    const isSvg = node instanceof SVGSVGElement;
    const area = Math.min(rect.width, pageW) * rect.height;

    let chars = 0;
    for (const child of node.childNodes) if (child.nodeType === 3) chars += child.textContent.trim().length;
    if ((tag === "input" || tag === "textarea") && node.value) chars += Math.min(40, String(node.value).length);

    // Colour: backgrounds by area, text by characters, borders by length.
    const bg = color(cs.backgroundColor);
    if (bg) addColor(bg, "bg", area);
    if (cs.backgroundImage && cs.backgroundImage.includes("gradient(")) {
      bump(gradients, cs.backgroundImage.slice(0, 300), area);
      const stops = colorsIn(cs.backgroundImage);
      for (const stop of stops) addColor(stop, "gradient", area / stops.length);
    }
    if (chars) {
      const fg = color(cs.color);
      const font = fontOf(cs);
      const block = node.closest("h1,h2,h3,h4,h5,h6,p,li,a,button,label,th,td,figcaption,blockquote,pre,code,small,dt,dd,legend,summary,input,textarea,select");
      const heading = node.closest("[role=heading]");
      const role = heading && !block ? `h${heading.getAttribute("aria-level") || 2}` : block ? block.tagName.toLowerCase() : tag;
      if (fg) {
        addColor(fg, "text", chars);
        bump(pairs, `${fg.hex}|${backdrop(node)}`, chars);
        const kind = /^h[1-6]$/.test(role) ? "heading" : /^(p|li|dd|td|blockquote|figcaption|small|dt)$/.test(role) ? "body" : role === "a" ? "link" : role === "button" ? "button" : role === "label" || role === "legend" ? "label" : "other";
        bump(textColors, `${kind}|${fg.hex}`, chars);
      }
      const key = [font.family, font.size, font.weight, font.lh, font.ls, font.transform, font.style].join("|");
      const entry = texts[key] || (texts[key] = { ...font, chars: 0, n: 0, tags: {}, samples: [] });
      entry.chars += chars;
      entry.n += 1;
      bump(entry.tags, role, chars);
      if (entry.samples.length < 2) {
        const sample = clean(Array.from(node.childNodes).filter((child) => child.nodeType === 3).map((child) => child.textContent).join(" "));
        if (sample && !entry.samples.includes(sample)) entry.samples.push(sample);
      }
    }
    const border = borderOf(cs);
    border.forEach((side, index) => {
      if (!side) return;
      addColor({ hex: side.hex }, "border", index % 2 === 0 ? rect.width : rect.height);
      bump(borderWidths, side.width);
      bump(borderStyles, side.style);
    });
    const hasBorder = border.some(Boolean);
    const shadow = shadowOf(cs.boxShadow);
    if (shadow) {
      bump(shadows, shadow, 1);
      for (const c of colorsIn(shadow)) addColor(c, "shadow", 1);
    }
    if (cs.outlineStyle !== "none" && num(cs.outlineWidth) > 0) addColor(color(cs.outlineColor), "outline", 1);
    if (cs.filter && cs.filter !== "none") bump(filters, `filter: ${cs.filter}`.slice(0, 120));
    if (cs.backdropFilter && cs.backdropFilter !== "none") bump(filters, `backdrop-filter: ${cs.backdropFilter}`.slice(0, 120));

    // Shape: radii on things that paint.
    const paints = bg || hasBorder || shadow || ["img", "video", "canvas", "picture", "iframe"].includes(tag);
    if (paints && !(isSvg && rect.width < 64)) bump(radii, String(radiusOf(cs, rect)));

    // Spacing: padding, margin (not auto-centring) and gaps.
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      const value = num(cs[`padding${side}`]);
      if (value > 0 && value <= 400) bump(spacing.padding, round(value, 1));
    }
    const centred = cs.marginLeft === cs.marginRight && num(cs.marginLeft) > 0;
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      if (centred && (side === "Left" || side === "Right")) continue;
      const value = num(cs[`margin${side}`]);
      if (value > 0 && value <= 400) bump(spacing.margin, round(value, 1));
    }
    if (cs.display.includes("flex") || cs.display.includes("grid")) {
      for (const gap of [cs.rowGap, cs.columnGap]) {
        const value = num(gap);
        if (gap !== "normal" && value > 0 && value <= 400) bump(spacing.gap, round(value, 1));
      }
      if (cs.display.includes("grid")) {
        const columns = cs.gridTemplateColumns.split(" ").filter((part) => /px$/.test(part)).length;
        if (columns > 1) bump(gridCols, columns);
      }
    }

    // Layout: centred containers, max-widths, full-width sections and their vertical padding.
    if (cs.maxWidth !== "none" && rect.width >= pageW * 0.4) bump(maxWidths, cs.maxWidth);
    if (rect.width >= pageW * 0.45 && rect.width < pageW - 4 && Math.abs(rect.left - (pageW - rect.right)) < 3) bump(containers, Math.round(rect.width));
    if (rect.width >= pageW * 0.95 && rect.height >= Math.min(vh * 0.35, 320)) {
      if (bg && sections.length < 80) sections.push({ y: Math.round(rect.top + scrollTop), h: Math.round(rect.height), bg: bg.hex });
      for (const pad of [cs.paddingTop, cs.paddingBottom]) if (num(pad) >= 24) bump(sectionPads, round(num(pad)));
    }

    // Motion.
    if (cs.transitionDuration && cs.transitionDuration !== "0s") {
      const props = cs.transitionProperty.split(",").map((part) => part.trim());
      const durations = cs.transitionDuration.split(",").map((part) => part.trim());
      const easings = cs.transitionTimingFunction.split(/,(?![^(]*\))/).map((part) => part.trim());
      props.forEach((prop, i) => {
        const duration = durations[i % durations.length];
        if (duration === "0s") return;
        bump(transitions, `${duration}|${easings[i % easings.length]}`);
        bump(transitionProps, prop);
      });
    }
    if (cs.animationName && cs.animationName !== "none") bump(animations, `${cs.animationName}|${cs.animationDuration}|${cs.animationTimingFunction}`.slice(0, 160));

    // Icons and graphics.
    if (isSvg) {
      if (rect.width <= 64 && rect.height <= 64 && rect.width >= 8) {
        const vb = node.viewBox && node.viewBox.baseVal && node.viewBox.baseVal.width ? node.viewBox.baseVal : null;
        const box = vb ? Math.max(vb.width, vb.height) : Math.max(rect.width, rect.height);
        let shapes = Array.from(node.querySelectorAll("path,circle,rect,line,polyline,polygon,ellipse"));
        if (!shapes.length) {
          const use = node.querySelector("use");
          const ref = use && (use.getAttribute("href") || use.getAttribute("xlink:href"));
          const target = ref && ref.startsWith("#") ? doc.getElementById(ref.slice(1)) : null;
          if (target) shapes = Array.from(target.querySelectorAll("path,circle,rect,line,polyline,polygon,ellipse"));
        }
        if (shapes.length) {
          let strokeWidth = 0, stroked = 0, filled = 0;
          const caps = {}, joins = {};
          const paints = new Set();
          for (const shape of shapes.slice(0, 40)) {
            const scs = getComputedStyle(shape);
            const sw = num(scs.strokeWidth);
            const hasStroke = scs.stroke !== "none" && sw > 0 && !!color(scs.stroke);
            const hasFill = scs.fill !== "none" && !!color(scs.fill);
            if (hasStroke) {
              stroked++;
              strokeWidth = strokeWidth || sw;
              bump(caps, scs.strokeLinecap);
              bump(joins, scs.strokeLinejoin);
              paints.add(color(scs.stroke).hex);
            }
            if (hasFill) {
              filled++;
              paints.add(color(scs.fill).hex);
            }
          }
          // Logos and brand marks (three or more colours, or far from square) aren't the site's icon style,
          // nor are tiles and avatars: one filled shape covering the box behind a glyph (payment marks, initials).
          const aspect = rect.width / rect.height;
          const named = node.closest("[class*=logo i],[id*=logo i],[aria-label*=logo i],[class*=brand i],[class*=partner i],[class*=customer i],[class*=client i],[class*=wordmark i],[class*=company i],[class*=payment-method i]");
          const outbound = node.closest("a[href^='http']") && !node.closest("a[href^='http']").href.includes(location.hostname.replace(/^www\./, ""));
          const tile = paints.size === 2 && shapes.slice(0, 40).some((shape) => {
            const b = shape.getBoundingClientRect();
            const scs = getComputedStyle(shape);
            return scs.fill !== "none" && !!color(scs.fill) && b.width * b.height >= rect.width * rect.height * 0.8;
          });
          const logo = paints.size >= 3 || aspect < 0.75 || aspect > 1.34 || !!named || !!outbound || tile;
          if (!logo) for (const hex of paints) addColor({ hex }, "icon", 1);
          if (icons.length < 120) icons.push({
            w: round(rect.width, 1), h: round(rect.height, 1),
            box: round(box, 2),
            kind: stroked && !filled ? "outline" : filled && !stroked ? "solid" : stroked && filled ? "mixed" : "unknown",
            sw: round(strokeWidth, 2), sw24: strokeWidth ? round((strokeWidth / box) * 24, 2) : null,
            cap: top(caps), join: top(joins), shapes: shapes.length,
            current: /currentcolor/i.test(node.outerHTML.slice(0, 4000)),
            colors: paints.size,
            logo,
            id: markId(node, logo ? "g" : "i"),
            el: node,
          });
        }
      } else if (rect.width >= 120 && graphics.length < 40) {
        graphics.push({ kind: "svg", w: Math.round(rect.width), h: Math.round(rect.height), y: Math.round(rect.top + scrollTop) });
      }
    } else if (tag === "img") {
      images++;
      if (/\.svg(\?|#|$)/i.test(node.currentSrc || node.src || "")) svgImages++;
    } else if (tag === "video") videos++;
    else if (tag === "canvas" && area >= vw * vh * 0.08) canvases.push({ w: Math.round(rect.width), h: Math.round(rect.height), y: Math.round(rect.top + scrollTop) });

    // Components.
    const label = clean(node.textContent || node.value || node.getAttribute("aria-label") || "", 40);
    const isInteractive = interactive(node, tag);
    if (isInteractive && rect.height >= 20 && rect.height <= 84 && rect.width >= 24 && rect.width <= 520) {
      if (bg || hasBorder || (cs.backgroundImage && cs.backgroundImage.includes("gradient("))) {
        if (buttons.length < 80) buttons.push({ ...recipe(node, cs, rect, label), inner: innerPad(node, rect), id: markId(node, "b"), icon: !label && !!node.querySelector("svg") });
      } else if (tag === "a" && label) {
        const inText = !!node.closest("p,li,td,dd,blockquote,figcaption");
        const key = [color(cs.color)?.hex, cs.textDecorationLine, fontOf(cs).weight, inText ? "in-text" : "standalone"].join("|");
        const entry = links[key] || (links[key] = { fg: color(cs.color)?.hex ?? null, decoration: cs.textDecorationLine, thickness: cs.textDecorationThickness, offset: cs.textUnderlineOffset, weight: fontOf(cs).weight, where: inText ? "in-text" : "standalone", n: 0, id: markId(node, "l") });
        entry.n++;
      }
    }
    if ((tag === "input" && !/^(hidden|checkbox|radio|range|file|color|submit|button|reset|image)$/i.test(node.type)) || tag === "textarea" || tag === "select") {
      if (inputs.length < 30) {
        const own = recipe(node, cs, rect, clean(node.getAttribute("placeholder") || node.getAttribute("aria-label") || "", 40));
        let box = null;
        if (!own.bg && !own.border) {
          for (let up = node.parentElement, i = 0; up && i < 3 && !box; up = up.parentElement, i++) {
            const ucs = getComputedStyle(up), ur = up.getBoundingClientRect();
            const drawn = color(ucs.backgroundColor) || borderOf(ucs).some(Boolean);
            if (drawn && Math.abs(ur.height - rect.height) <= 16 && ur.width <= rect.width + 120) box = recipe(up, ucs, ur, own.label);
          }
        }
        inputs.push({ ...(box ? { ...box, fg: own.fg, font: own.font, wrapper: true } : own), placeholder: color(getComputedStyle(node, "::placeholder").color)?.hex ?? null, id: markId(node, "f") });
      }
    }
    if (!isInteractive || tag === "a") {
      const parentBg = backdrop(node.parentElement);
      const lifts = (bg && bg.hex !== parentBg) || shadow || border.filter(Boolean).length === 4;
      const radius = radiusOf(cs, rect);
      if (lifts && radius !== 0 && rect.width >= 140 && rect.height >= 80 && rect.width <= pageW * 0.94 && num(cs.paddingTop) + num(cs.paddingLeft) >= 16 && (node.textContent || "").trim()) {
        if (cards.length < 80) cards.push(recipe(node, cs, rect, clean(node.textContent || "", 40)));
      } else if ((bg || hasBorder) && !isInteractive && rect.height >= 14 && rect.height <= 28 && num(cs.fontSize) <= 14 && rect.width <= 240 && label && label.length <= 24 && (radius === "full" || cs.textTransform === "uppercase" || num(cs.fontSize) <= 12)) {
        if (badges.length < 40) badges.push(recipe(node, cs, rect, label));
      }
    }
    if (!nav && /^(header|nav)$/.test(tag) && rect.top + scrollTop <= 8 && rect.width >= pageW * 0.9) {
      nav = { ...recipe(node, cs, rect, ""), position: cs.position, fg: color(cs.color)?.hex ?? null };
    }
    if (!footer && tag === "footer" && rect.width >= pageW * 0.9) footer = { bg: bg?.hex ?? backdrop(node), fg: color(cs.color)?.hex ?? null, y: Math.round(rect.top + scrollTop), h: Math.round(rect.height) };
  }

  // Icons' real drawing style, from their pixels (the first 48 distinct ones that aren't logos).
  const inked = new Set();
  for (const icon of icons) {
    const key = icon.el.innerHTML.slice(0, 300);
    if (icon.logo || inked.has(key) || inked.size >= 48) { delete icon.el; continue; }
    inked.add(key);
    const ink = await inkOf(icon.el);
    if (ink) { icon.coverage = ink.coverage; icon.line24 = ink.line24; }
    delete icon.el;
  }

  // ——— The root: custom properties, fonts, meta ———

  const root = getComputedStyle(doc.documentElement);
  const body = doc.body ? getComputedStyle(doc.body) : root;
  // The page's own background: body or html, else (both transparent) what shows behind the content at
  // the left edge of the first screen, where the page usually shows through.
  const pageBg = (() => {
    const own = [color(body.backgroundColor), color(root.backgroundColor)].find((c) => c && c.hex.length === 7);
    if (own) return own.hex;
    const seen = {};
    for (const f of [0.15, 0.35, 0.55, 0.75, 0.95]) {
      const el = doc.elementFromPoint(6, vh * f);
      if (el) bump(seen, backdrop(el));
    }
    return top(seen) ?? "#ffffff";
  })();
  const vars = {};
  let varCount = 0;
  for (let i = 0; i < root.length && varCount < 2500; i++) {
    const name = root[i];
    if (!name.startsWith("--")) continue;
    const value = root.getPropertyValue(name).trim();
    if (!value || value.length > 240) continue;
    const c = /^(#|rgb|hsl|oklch|oklab|lab|lch|color\(|hwb)/i.test(value) ? color(value) : null;
    vars[name] = c ? { value, hex: c.hex } : { value };
    varCount++;
  }

  const faces = {};
  if (doc.fonts) {
    for (const face of doc.fonts) {
      const family = face.family.replace(/["']/g, "");
      const key = `${family}|${face.weight}|${face.style}`;
      faces[key] = { family, weight: face.weight, style: face.style, status: face.status };
    }
  }

  const meta = (name) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute("content") || null;
  const frameworks = [];
  if (window.__NEXT_DATA__ || doc.getElementById("__next") || doc.querySelector("script[src*='/_next/']")) frameworks.push("Next.js");
  if (doc.documentElement.dataset.wfPage) frameworks.push("Webflow");
  if (doc.querySelector("[data-framer-name],[data-framer-component-type]")) frameworks.push("Framer");
  if (window.Shopify) frameworks.push("Shopify");
  if (doc.querySelector("[class*='wp-block']")) frameworks.push("WordPress");
  if (doc.querySelector("[class*=' md:'],[class^='md:'],[class*=' lg:'],[class*='px-'][class*=' py-']")) frameworks.push("Tailwind classes");

  const sorted = (map, limit) => Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([value, count]) => ({ value, count: round(count, 1) }));

  return {
    version: 1,
    url: location.href,
    title: doc.title,
    viewport: { w: vw, h: vh },
    scheme: window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    docHeight: doc.documentElement.scrollHeight,
    elements,
    truncated,
    overlaysSkipped: overlays.size,
    meta: { lang: doc.documentElement.lang || null, themeColor: meta("theme-color"), colorScheme: meta("color-scheme"), generator: meta("generator"), frameworks },
    root: {
      bg: pageBg,
      fg: color(body.color)?.hex ?? null,
      font: body.fontFamily,
      size: num(body.fontSize),
      lh: body.lineHeight,
      smoothing: body.webkitFontSmoothing || null,
      colorScheme: root.colorScheme || null,
    },
    colors: Object.values(colors).map((c) => ({ ...c, w: round(c.w, 1) })).sort((a, b) => b.w - a.w).slice(0, 400),
    texts: Object.values(texts).sort((a, b) => b.chars - a.chars).slice(0, 160),
    textColors: sorted(textColors, 80),
    pairs: sorted(pairs, 80),
    spacing: { padding: sorted(spacing.padding, 60), margin: sorted(spacing.margin, 60), gap: sorted(spacing.gap, 40) },
    radii: sorted(radii, 40),
    shadows: sorted(shadows, 40),
    borders: { widths: sorted(borderWidths, 10), styles: sorted(borderStyles, 6) },
    layout: { maxWidths: sorted(maxWidths, 20), containers: sorted(containers, 20), gridCols: sorted(gridCols, 10), sectionPads: sorted(sectionPads, 20), sections },
    motion: { transitions: sorted(transitions, 30), properties: sorted(transitionProps, 20), animations: sorted(animations, 20) },
    effects: { gradients: sorted(gradients, 20), filters: sorted(filters, 20) },
    icons,
    graphics: { svgs: graphics, canvases, images, svgImages, videos },
    components: { buttons, inputs, cards, badges, links: Object.values(links).sort((a, b) => b.n - a.n).slice(0, 12), nav, footer },
    fonts: Object.values(faces).slice(0, 80),
    vars,
  };
}
