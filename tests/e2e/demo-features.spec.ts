import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

// The judges' page shows every feature with a real screenshot in the visitor's own language.
test("demo features: 19 screenshots in the chosen language, each file exists", async ({ page }) => {
  await chooseLanguage(page, "العربية");
  await page.goto("/demo");
  const features = page.getByTestId("features");
  await expect(features.getByRole("heading", { level: 2 })).toHaveText("المميزات");
  const imgs = features.locator("img");
  await expect(imgs).toHaveCount(19);
  for (const src of await imgs.evaluateAll((els) => els.map((e) => e.getAttribute("src")!))) {
    expect(src).toMatch(/^\/demo\/features\/ar\//);
    expect((await page.request.get(src)).status(), src).toBe(200);
  }
});
