import { expect, test } from "@playwright/test";
import { chooseLanguage } from "./helpers";

// Sign in never creates an account: an unknown number or a wrong PIN is refused.
for (const [what, phone, pin] of [["unknown number", "0509876543", "1234"], ["wrong PIN", "0500000002", "9999"]]) {
  test(`sign in refuses: ${what}`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "runs once");
    await chooseLanguage(page, "English");
    await page.goto("/signin");
    await page.locator("#phone").fill(phone);
    await page.locator("#pin").fill(pin);
    await page.locator("form button[type=submit]").click();
    await expect(page.getByText("The number or PIN is not correct.")).toBeVisible();
    await expect(page).toHaveURL(/\/signin/);
  });
}
