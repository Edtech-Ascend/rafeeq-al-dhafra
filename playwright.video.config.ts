// Re-records the demo video and screenshots in public/demo (not part of the test suite):
// CI=1 npx playwright test -c playwright.video.config.ts, then join the two .webm files with ffmpeg (see git log).
import base from "./playwright.config";
import { defineConfig } from "@playwright/test";
const ws = Array.isArray(base.webServer) ? base.webServer[0] : base.webServer!;
export default defineConfig({ ...base, testDir: "tests/video", projects: [{ name: "video" }], retries: 0, timeout: 180_000,
  use: { ...base.use, launchOptions: { ...(base.use?.launchOptions ?? {}), slowMo: 250 } },
  webServer: { ...ws, env: { ...ws.env, TRANSLATOR: "off" } } });
