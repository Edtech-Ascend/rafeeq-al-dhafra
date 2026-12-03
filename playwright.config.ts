import { defineConfig, devices } from "@playwright/test";
import path from "node:path";

const PORT = 3200;
const prod = !!process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: prod ? 1 : 0,
  reporter: prod ? [["list"], ["html", { open: "never" }]] : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    screenshot: "only-on-failure",
    // Optional: use a browser already on the machine (PW_CHROMIUM=/path/to/chrome).
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: "phone", use: { ...devices["iPhone 13"], browserName: "chromium", viewport: { width: 375, height: 812 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: prod ? "npm run start:standalone" : `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/language`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      PORT: String(PORT),
      DB_PATH: `${process.cwd()}/test-results/e2e.db`,
      SEED: "demo",
      TRANSLATOR: "mock",
      SEED_PIN: "1234",
      ADMIN_PHONES: "0500000002",
      POIS_FIXTURE: path.resolve("tests/fixtures/overpass-sample.json"),
      INSECURE_COOKIES: "1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
