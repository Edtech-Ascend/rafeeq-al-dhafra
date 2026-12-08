import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

// Automated browsers skip the welcome cards; this test asks for them.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("rafeeq-guide-test", "1"));
});

test("first visit: welcome cards, then a tour of the home page", async ({ page }, info) => {
  await chooseLanguage(page, "English");
  const welcome = page.getByTestId("guide-welcome");
  await expect(welcome.getByRole("heading", { name: "Welcome to Rafeeq" })).toBeVisible();
  await welcome.getByRole("button", { name: "Next" }).click();
  await welcome.getByRole("button", { name: "Next" }).click();
  await welcome.getByRole("button", { name: "Show me around" }).click();
  const pop = page.locator(".driver-popover");
  await expect(pop).toContainText("Explore the map");
  await page.screenshot({ path: info.outputPath("tour.png") });
  await pop.getByRole("button", { name: "Next" }).click();
  await expect(pop).toContainText("Ask local people");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(welcome).toBeHidden();
});

test("? answers a question and shows where to tap", async ({ page }, info) => {
  await chooseLanguage(page, "العربية");
  await page.getByTestId("guide-welcome").getByRole("button", { name: "تخطَّ" }).click();
  await page.getByRole("button", { name: "طريقة استخدام رفيق" }).first().click();
  await page.getByTestId("guide-search").fill("كيف أطلب الإسعاف");
  const first = page.getByTestId("guide-topics").locator("li").first();
  await expect(first).toContainText("الطوارئ");
  await first.getByRole("button").first().click();
  await page.screenshot({ path: info.outputPath("sheet.png") });
  await first.getByRole("button", { name: "أرِني" }).click();
  await expect(page).toHaveURL(/\/sos$/);
  await expect(page.locator(".driver-popover")).toContainText("اضغط على رقم");
  await page.screenshot({ path: info.outputPath("show-me.png") });
});
