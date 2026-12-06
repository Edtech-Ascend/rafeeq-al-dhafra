import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
});

describe("unread messages and dialect", () => {
  it("counts messages from others until the chat is opened", async () => {
    const { db } = await import("@/lib/server/db");
    const data = await import("@/lib/server/data");
    const add = (n: string, p: string) => Number(db().prepare("INSERT INTO users (name, phone, pin_hash) VALUES (?, ?, 'x')").run(n, p).lastInsertRowid);
    const a = add("A", "0501111111"), b = add("B", "0502222222");
    const chat = data.openChat(a, b, null)!;
    data.addMessage(chat, a, "hi", "en");
    data.addMessage(chat, a, "there", "en");
    data.addMessage(chat, b, "hey", "en");
    expect(data.unreadCount(b)).toBe(2);
    expect(data.unreadByChat(b).get(chat)).toBe(2);
    expect(data.unreadCount(a)).toBe(1);
    data.markRead(chat, b);
    expect(data.unreadCount(b)).toBe(0);
  });

  it("maps a country to its dialect", async () => {
    const { dialectOf, isCountry } = await import("@/lib/dialects");
    expect(dialectOf("ae")).toBe("Emirati");
    expect(dialectOf("kw")).toBe("Kuwaiti");
    expect(dialectOf("xx")).toBe("");
    expect(isCountry("__proto__")).toBe(false);
  });
});
