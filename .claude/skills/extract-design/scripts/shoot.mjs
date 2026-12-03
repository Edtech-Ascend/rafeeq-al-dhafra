#!/usr/bin/env node
// Screenshots a page (a URL or a local .html file) at desktop and phone widths, so you can look at it
// next to the real site. Uses the same Playwright and browser as extract.mjs.
//
//   node shoot.mjs <url-or-file> [--out shots] [--width 1440] [--phone] [--full] [--dark] [--name preview]
//
//   --phone   also a 390px-wide shot
//   --full    the whole page, not just the first screen (long pages are cut at 8000px)
//   --dark    with the system set to dark mode
import { mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { DESKTOP, PHONE, launch, loadPlaywright } from "./lib/browser.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const option = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback;
};
const target = argv.find((arg) => !arg.startsWith("--") && !Object.values({ out: option("out"), width: option("width"), name: option("name") }).includes(arg));
if (!target) {
  process.stderr.write("Usage: node shoot.mjs <url-or-file> [--out shots] [--width 1440] [--phone] [--full] [--dark] [--name preview]\n");
  process.exit(1);
}
const url = /^https?:\/\//i.test(target) ? target : pathToFileURL(resolve(target)).href;
const out = resolve(option("out", "shots"));
const name = option("name", "shot");
mkdirSync(out, { recursive: true });

const { chromium } = await loadPlaywright();
const browser = await launch(chromium);
const saved = [];
try {
  const sizes = [{ label: "desktop", ...DESKTOP, viewport: { width: Number(option("width", 1440)), height: 900 } }];
  if (flag("phone")) sizes.push({ label: "phone", ...PHONE });
  for (const { label, ...context } of sizes) {
    const page = await browser.newPage({ ...context, colorScheme: flag("dark") ? "dark" : "light" });
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => page.waitForLoadState("load"));
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(400);
    const file = join(out, `${name}-${label}.png`);
    if (flag("full")) {
      const height = Math.min(8000, await page.evaluate(() => document.documentElement.scrollHeight));
      await page.screenshot({ path: file, clip: { x: 0, y: 0, width: context.viewport.width, height }, fullPage: true });
    } else await page.screenshot({ path: file });
    saved.push(file);
    await page.close();
  }
} finally {
  await browser.close();
}
for (const file of saved) process.stdout.write(`${file}\n`);
