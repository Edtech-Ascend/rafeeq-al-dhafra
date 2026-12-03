// Finds Playwright and a browser to drive. Playwright is looked for next to these scripts, then in the
// project you're running from, then globally; the browser is the Chrome (or Edge) already installed,
// else Playwright's own Chromium. Nothing is installed without you: when something's missing it says
// the exact command to run.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const scriptsDir = join(here, "..");

async function importFrom(base, name) {
  try {
    const require = createRequire(join(base, "noop.js"));
    return await import(pathToFileURL(require.resolve(name)).href);
  } catch {
    return null;
  }
}

export async function loadPlaywright() {
  let globalRoot = null;
  try { globalRoot = execSync("npm root -g", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* no npm */ }
  for (const base of [scriptsDir, process.cwd(), globalRoot && join(globalRoot, "..")].filter(Boolean)) {
    for (const name of ["playwright", "playwright-core"]) {
      const mod = await importFrom(base, name);
      const chromium = mod?.chromium ?? mod?.default?.chromium;
      if (chromium) return { chromium, devices: mod.devices ?? mod.default?.devices ?? {} };
    }
  }
  const message = [
    "Playwright isn't installed. Install it once, next to this script (about 13 MB, no browser download):",
    `  npm install --prefix "${scriptsDir}"`,
    "Then run the same command again.",
  ].join("\n");
  const error = new Error(message);
  error.code = "NO_PLAYWRIGHT";
  throw error;
}

/** Launches installed Chrome, then Edge, then Playwright's Chromium. */
export async function launch(chromium, { headed = false } = {}) {
  const tries = [{ channel: "chrome" }, { channel: "msedge" }, {}];
  const errors = [];
  for (const options of tries) {
    try {
      return await chromium.launch({ headless: !headed, ...options });
    } catch (error) {
      errors.push(`${options.channel ?? "playwright chromium"}: ${String(error.message).split("\n")[0]}`);
    }
  }
  const error = new Error([
    "No browser to drive. Install Google Chrome, or Playwright's Chromium:",
    `  npx playwright install chromium`,
    "Tried:",
    ...errors.map((line) => `  ${line}`),
  ].join("\n"));
  error.code = "NO_BROWSER";
  throw error;
}

export const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" };
