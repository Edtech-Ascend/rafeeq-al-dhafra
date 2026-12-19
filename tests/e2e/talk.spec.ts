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

test("face to face: what is said into the mic is read aloud in the other language by itself", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { spoken: string[]; SpeechRecognition: unknown };
    w.spoken = [];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { speak: (u: { text: string }) => w.spoken.push(u.text), cancel: () => {}, getVoices: () => [] },
    });
    // A fake mic that "hears" one sentence and stops.
    w.SpeechRecognition = class {
      lang = ""; interimResults = false; continuous = false; maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null; onerror: unknown = null; onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          const r = Object.assign([{ transcript: "Where is the mosque?" }], { isFinal: true });
          this.onresult?.({ results: [r] });
          this.onend?.();
        }, 50);
      }
      stop() {}
    };
  });
  await chooseLanguage(page, "English");
  await page.goto("/talk");
  await page.getByTestId("side-me").getByRole("button", { name: "Speak" }).click();
  await expect(page.getByTestId("side-them").getByTestId("said")).toHaveText("[ar] Where is the mosque?");
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual(["[ar] Where is the mosque?"]);
});
