import { expect, test } from "@playwright/test";
import { chooseLanguage, signIn } from "./helpers";

// Visitor (Russian) orders from Mohamed's family shop, Mohamed accepts,
// then they talk in a translated chat. Runs on the phone layout only.
test("visitor orders, family accepts, translated chat", async ({ browser }, info) => {
  test.skip(info.project.name !== "phone", "full flow runs once, on the phone layout");

  const visitorCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const familyCtx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const visitor = await visitorCtx.newPage();
  const family = await familyCtx.newPage();

  // Visitor: Russian, signs in as the sample visitor Anna.
  await chooseLanguage(visitor, "Русский");
  await signIn(visitor, "0500000021");
  await visitor.goto("/places/1");
  await expect(visitor.getByText(/^Мы выращиваем пальмы в Ливе/).first()).toBeVisible(); // sample story: hand-written Russian, not the machine translator
  await visitor.getByRole("button", { name: /Khalas/ }).click();
  await visitor.getByRole("button", { name: /Khalas/ }).last().click(); // second "+" for the same product
  await expect(visitor.getByText("70 AED").first()).toBeVisible();
  await visitor.locator("#note").fill("Camp near Moreeb dune, after 6 PM");
  await visitor.getByRole("button", { name: "Отправить заказ" }).click();
  await expect(visitor.getByRole("status")).toBeVisible();

  // Family: Arabic, Mohamed's shop account, accepts the order.
  await chooseLanguage(family, "العربية");
  await signIn(family, "0500000002");
  await family.goto("/bookings");
  const order = family.getByTestId("order").first();
  await expect(order).toContainText("Khalas dates 1 kg");
  await expect(order).toContainText("Camp near Moreeb dune");
  await order.getByRole("button", { name: "قبول" }).click();
  await expect(family.getByTestId("order").first()).toContainText("مقبول");

  // Visitor sees the accepted order (live update) and opens the chat.
  await visitor.goto("/bookings");
  await expect(visitor.getByTestId("order").first()).toContainText("Принят");
  await visitor.getByTestId("order").first().getByRole("button", { name: "Чат" }).click();
  await expect(visitor).toHaveURL(/\/chat\/\d+/);
  const chatUrl = visitor.url();

  await visitor.locator("#msg").fill("Здравствуйте! Когда вы привезёте финики?");
  await visitor.locator("#msg").press("Enter");
  await expect(visitor.getByTestId("message").last()).toContainText("Здравствуйте");

  // Family sees a red unread count before opening the chat.
  await family.goto("/chat");
  await expect(family.getByTestId("unread-badge").first()).toHaveText("1");
  await expect(family.getByTestId("chat-unread").first()).toHaveText("1");

  // Family reads it in Arabic (mock translation marks the target language) and replies.
  await family.goto(new URL(chatUrl).pathname);
  await expect(family.getByTestId("message").last()).toContainText("[ar] Здравствуйте");
  await family.getByTestId("message").last().locator("button[aria-expanded]").click();
  await expect(family.getByTestId("original")).toContainText("Здравствуйте");
  await family.locator("#msg").fill("أهلًا! سنصل بعد السادسة مساءً");
  await family.locator("#msg").press("Enter");

  // The reply arrives live on the visitor's open chat, translated into Russian.
  await expect(visitor.getByTestId("message").last()).toContainText("[ru] أهلًا");

  await visitorCtx.close();
  await familyCtx.close();
});
