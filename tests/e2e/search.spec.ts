import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

// The search bar understands plain words and opens what was found.
test("search finds farms and services, and results open", async ({ page }) => {
  await chooseLanguage(page, "English");
  const box = page.getByRole("searchbox");
  await box.fill("dates farm");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/map\?q=dates\+farm/);
  const results = page.getByTestId("search-results");
  await expect(results).toContainText("Al Ghuwair Palm Farm");
  await results.getByRole("link", { name: /Al Ghuwair Palm Farm/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Al Ghuwair Palm Farm");

  await page.goto("/map?q=" + encodeURIComponent("أقرب مسجد"));
  await expect(page.getByTestId("search-results")).toContainText("Test Mosque");
});
