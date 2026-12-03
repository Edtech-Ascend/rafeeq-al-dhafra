import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

test("face to face: what I say shows in the other person's language", async ({ page }) => {
  await chooseLanguage(page, "Русский");
  await page.goto("/talk");
  await expect(page.locator("#lang-me")).toHaveValue("ru");
  await expect(page.locator("#lang-them")).toHaveValue("ar");
  await page.locator("#talk-type").fill("Сколько стоят финики?");
  await page.locator("#talk-type").press("Enter");
  await expect(page.getByTestId("side-them").getByTestId("said")).toHaveText("[ar] Сколько стоят финики?");
});
