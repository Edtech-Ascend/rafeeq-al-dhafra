import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

test("a local provider can start UAE PASS verification", async ({ page }) => {
  await chooseLanguage(page, "English");
  await signIn(page, "0500000002"); // Mohamed (sample family + guide)
  await page.goto("/me");
  const card = page.getByTestId("verify");
  await expect(card.getByRole("link", { name: /Verify my ID with UAE PASS/ })).toHaveAttribute("href", "/api/uaepass/start");

  // The start link sends the browser to the official UAE PASS (staging) sign-in page.
  const res = await page.request.get("/api/uaepass/start", { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  const to = new URL(res.headers()["location"]);
  expect(to.origin).toBe("https://stg-id.uaepass.ae");
  expect(to.searchParams.get("client_id")).toBe("sandbox_stage");
  expect(to.searchParams.get("redirect_uri")).toMatch(/\/api\/uaepass\/callback$/);

  // A callback with a wrong state is refused.
  await page.goto("/api/uaepass/callback?code=x&state=wrong");
  await expect(page).toHaveURL(/\/me\?verify=failed/);
  await expect(card).toContainText("did not finish");
});

test("profile photo and about me can be saved", async ({ page }) => {
  await chooseLanguage(page, "English");
  await signIn(page, "0500000021"); // Anna
  await page.goto("/me");
  const form = page.getByTestId("profile-form");
  // a tiny real PNG
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await form.locator('input[type="file"]').setInputFiles({ name: "me.png", mimeType: "image/png", buffer: png });
  await form.locator("#bio").fill("I speak Russian and English");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("status")).toContainText("Saved");
  await page.goto("/me");
  await expect(page.locator('img[src^="/api/photo/"]').first()).toBeVisible();
});

test("country stays chosen after saving the profile", async ({ page }) => {
  await chooseLanguage(page, "English");
  await signIn(page, "0500000021"); // Anna
  await page.goto("/me");
  const form = page.getByTestId("profile-form");
  await form.locator("#country").selectOption("sd");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("status")).toContainText("Saved");
  await expect(form.locator("#country")).toHaveValue("sd");
  await page.goto("/me");
  await expect(page.getByTestId("profile-form").locator("#country")).toHaveValue("sd");
});
