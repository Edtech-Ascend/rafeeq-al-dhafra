import { afterAll, describe, expect, it } from "vitest";

const file = `/tmp/rafeeq-samples-${process.pid}.db`;
afterAll(async () => (await import("node:fs")).rmSync(file, { force: true }));

describe("sample data on the live site", () => {
  it("removes every sample person and place on start, keeps real ones, and never adds them back", async () => {
    process.env.DB_PATH = file;
    process.env.SEED = "demo";
    const { db, removeSamples } = await import("@/lib/server/db");
    const d = db();
    expect((d.prepare("SELECT COUNT(*) AS n FROM users WHERE is_sample = 1").get() as { n: number }).n).toBeGreaterThan(0);

    // A real visitor who ordered from and chatted with a sample shop.
    const real = Number(d.prepare("INSERT INTO users (name, phone, pin_hash) VALUES ('Real', '0509999999', 'x')").run().lastInsertRowid);
    const shop = d.prepare("SELECT id, owner_id FROM places WHERE is_sample = 1 AND owner_id IS NOT NULL").get() as { id: number; owner_id: number };
    const order = Number(d.prepare("INSERT INTO orders (place_id, visitor_id, status, total_aed) VALUES (?, ?, 'new', 10)").run(shop.id, real).lastInsertRowid);
    const product = d.prepare("SELECT id FROM products WHERE place_id = ?").get(shop.id) as { id: number };
    d.prepare("INSERT INTO order_items (order_id, product_id, name, qty, price_aed) VALUES (?, ?, 'x', 1, 10)").run(order, product.id);
    const chat = Number(d.prepare("INSERT INTO chats (a_id, b_id, place_id) VALUES (?, ?, ?)").run(real, shop.owner_id, shop.id).lastInsertRowid);
    d.prepare("INSERT INTO messages (chat_id, sender_id, text, lang) VALUES (?, ?, 'hi', 'en')").run(chat, shop.owner_id);

    removeSamples(d);
    const count = (sql: string) => (d.prepare(sql).get() as { n: number }).n;
    expect(count("SELECT COUNT(*) AS n FROM users WHERE is_sample = 1")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM places WHERE is_sample = 1")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM experiences")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM reviews")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM chats")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM orders")).toBe(0);
    expect(count("SELECT COUNT(*) AS n FROM users WHERE name = 'Real'")).toBe(1);
    expect(count("SELECT COUNT(*) AS n FROM places WHERE source != ''")).toBeGreaterThan(5);
    d.close();

    // Restart with the default seed (as on the live site): no samples come back.
    delete (globalThis as { __rafeeqDb?: unknown }).__rafeeqDb;
    delete process.env.SEED;
    const again = db();
    expect((again.prepare("SELECT COUNT(*) AS n FROM places WHERE is_sample = 1").get() as { n: number }).n).toBe(0);
    expect((again.prepare("SELECT COUNT(*) AS n FROM users WHERE name = 'Real'").get() as { n: number }).n).toBe(1);
    again.close();
  });
});
