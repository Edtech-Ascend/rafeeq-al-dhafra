import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// A 1x1 PNG, standing in for a tester's photo.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

// One link with everything: install steps, team, code, and real tester feedback that the team checks first.
test("a tester sends feedback with a photo, the team shows it, and it can be exported", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "runs once");
  const tester = await (await browser.newContext()).newPage();
  await chooseLanguage(tester, "English");
  await tester.goto("/showcase");
  await expect(tester).toHaveURL(/\/demo$/);
  await expect(tester.getByTestId("install")).toContainText("iPhone and iPad");
  await expect(tester.getByTestId("team")).toContainText("Mohamed Hassan Abdelgadir");
  await expect(tester.getByTestId("repo")).toHaveAttribute("href", "https://github.com/Edtech-Ascend/rafeeq-al-dhafra");
  await expect(tester.getByTestId("feedback-item").filter({ hasText: "Layla" })).toHaveCount(0);

  const form = tester.getByTestId("feedback-form");
  await form.locator("#fb-name").fill("Layla");
  await form.locator("#fb-who").fill("Teacher in Madinat Zayed");
  await form.getByText("Map", { exact: true }).click();
  await form.getByText("Talk", { exact: true }).click();
  await form.locator('label:has(input[name="stars"][value="4"])').click();
  await form.locator("#fb-text").fill("The map found the mosque near me quickly.");
  await form.locator("#fb-media").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
  await form.locator('input[name="agree"]').check();
  await form.getByTestId("feedback-send").click();
  await expect(tester.getByTestId("feedback-note")).toContainText("Thank you");
  // Not public until the team checks it.
  await expect(tester.getByTestId("feedback-item").filter({ hasText: "Layla" })).toHaveCount(0);

  const team = await (await browser.newContext()).newPage();
  await chooseLanguage(team, "English");
  await signIn(team, "0500000002");
  await team.goto("/admin");
  const item = team.getByTestId("admin-feedback-item").filter({ hasText: "Layla" });
  await expect(item).toContainText("Teacher in Madinat Zayed");
  await item.getByRole("button", { name: "Show" }).click();
  await expect(team.getByTestId("admin-feedback-item").filter({ hasText: "Layla" })).toContainText("Shown");
  const csv = await (await team.request.get("/api/feedback/export")).text();
  expect(csv).toContain("Teacher in Madinat Zayed");
  expect((await tester.request.get("/api/feedback/export")).status()).toBe(403);

  await tester.goto("/demo");
  const shown = tester.getByTestId("feedback-item").filter({ hasText: "Layla" });
  await expect(shown).toContainText("The map found the mosque");
  await expect(shown).toContainText("Map");
  const src = await shown.locator("img").getAttribute("src");
  expect((await tester.request.get(src!)).headers()["content-type"]).toBe("image/webp");
});
