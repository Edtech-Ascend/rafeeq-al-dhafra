import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// Visitor books a farm tour and gets a QR ticket; the farm owner opens the ticket (what the QR does) and checks them in.
test("visitor books an experience, owner checks in with the ticket", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "full flow runs once, on the phone layout");
  const visitorCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const ownerCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const visitor = await visitorCtx.newPage();
  const owner = await ownerCtx.newPage();

  await chooseLanguage(visitor, "English");
  await signIn(visitor, "0500000023"); // Sarah (sample visitor)
  await visitor.goto("/places/4"); // Al Ghuwair Palm Farm
  const card = visitor.getByTestId("experience").first();
  await expect(card).toContainText("40 AED per person");
  await card.locator("input[name=people]").fill("2");
  await card.getByTestId("book").click();
  await expect(visitor).toHaveURL(/\/tickets\/[\w-]+$/);
  await expect(visitor.getByTestId("ticket-status")).toHaveText("Booked");
  await expect(visitor.getByTestId("ticket").locator("svg").first()).toBeVisible();
  const ticketUrl = visitor.url();

  await chooseLanguage(owner, "العربية");
  await signIn(owner, "0500000013"); // Saeed, the farm owner
  await owner.goto("/bookings");
  await expect(owner.getByTestId("ticket-link").first()).toContainText("Sarah");
  await owner.goto(ticketUrl);
  await owner.getByTestId("checkin").click();
  await expect(owner.getByTestId("ticket-status")).toHaveText("تم الحضور");

  await visitor.reload();
  await expect(visitor.getByTestId("ticket-status")).toHaveText("Checked in");
  await visitorCtx.close();
  await ownerCtx.close();
});
