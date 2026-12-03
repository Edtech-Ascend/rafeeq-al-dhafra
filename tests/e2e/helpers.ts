import { expect, type Page } from "@playwright/test";

export async function chooseLanguage(page: Page, nativeName: string) {
  await page.goto("/language");
  await page.getByRole("button", { name: nativeName }).click();
  await expect(page).toHaveURL(/\/$/);
}

export async function signIn(page: Page, phone: string, pin = "1234") {
  await page.goto("/signin");
  await page.locator("#phone").fill(phone);
  await page.locator("#pin").fill(pin);
  await page.locator("form button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.startsWith("/signin"));
}
