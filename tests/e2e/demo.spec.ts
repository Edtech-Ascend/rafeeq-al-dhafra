import { expect, test } from "@playwright/test";

// The judges' page: no language step, one tap into a sample account.
test("demo page signs in as a sample visitor or provider in one tap", async ({ browser }) => {
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/demo");
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText("Rafeeq Al Dhafra");
  await expect(visitor.getByTestId("demo-video")).toHaveCount(0); // the 1-minute intro was removed; the story covers it
  await expect(visitor.getByTestId("demo-story")).toHaveAttribute("src", /\/demo\/media\/en\/story.mp4/);
  await expect(visitor.getByTestId("demo-doc")).toContainText("The problem");
  expect((await visitor.request.get("/demo/media/en/story.mp4")).status()).toBe(200);
  await visitor.getByTestId("demo-visitor").click();
  await expect(visitor).toHaveURL(/\/map$/);

  const owner = await (await browser.newContext()).newPage();
  await owner.goto("/demo");
  await owner.getByTestId("demo-provider").click();
  await expect(owner).toHaveURL(/\/places\/4/);
  await expect(owner.getByTestId("experiences")).toContainText("Add a time");
});

test("changing the language from the top bar stays on the same page", async ({ page }) => {
  await page.goto("/demo");
  await page.locator('header a[href^="/language"]').first().click();
  await page.getByRole("button", { name: "العربية" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("رفيق الظفرة");
});

test("the demo page follows any language, not only English and Arabic", async ({ page }) => {
  await page.goto("/demo");
  await page.locator('header a[href^="/language"]').first().click();
  await page.getByRole("button", { name: "Русский" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("[ru] Rafeeq Al Dhafra"); // test translator marks its output
});

test("the one link shows how to install on every device, and /showcase lands on it", async ({ page }) => {
  await page.goto("/showcase");
  await expect(page).toHaveURL(/\/demo$/);
  const install = page.getByTestId("install");
  for (const device of ["Android", "iPhone and iPad", "Windows, Mac and Linux"]) await expect(install).toContainText(device);
  await expect(install).toContainText("not on Google Play or the App Store yet");
});
