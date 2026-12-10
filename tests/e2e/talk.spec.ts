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

test("face to face: the translation is never read aloud until the speaker is tapped", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { spoken: string[] };
    w.spoken = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { speak: (u: { text: string }) => w.spoken.push(u.text), cancel: () => {}, getVoices: () => [] },
    });
  });
  await chooseLanguage(page, "English");
  await page.goto("/talk");
  await page.locator("#talk-type").fill("Are you lost?");
  await page.locator("#talk-type").press("Enter");
  const them = page.getByTestId("side-them");
  await expect(them.getByTestId("said")).toHaveText("[ar] Are you lost?");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual([]);
  await them.getByRole("button", { name: "Listen" }).click();
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual(["[ar] Are you lost?"]);
});
