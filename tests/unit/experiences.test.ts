import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
});

describe("experience booking", () => {
  it("reads a datetime-local value as UAE time", async () => {
    const { uaeLocalToMs } = await import("@/lib/server/experiences");
    expect(uaeLocalToMs("2026-12-10T16:00")).toBe(Date.UTC(2026, 11, 10, 12, 0));
    expect(uaeLocalToMs("tomorrow")).toBeNull();
  });

  it("books seats, refuses when full, checks in and cancels by the right person only", async () => {
    const { db } = await import("@/lib/server/db");
    const exp = await import("@/lib/server/experiences");
    const add = (n: string, p: string) => Number(db().prepare("INSERT INTO users (name, phone, pin_hash) VALUES (?, ?, 'x')").run(n, p).lastInsertRowid);
    const owner = add("Owner", "0503333331"), v1 = add("V1", "0503333332"), v2 = add("V2", "0503333333");
    const place = Number(db().prepare("INSERT INTO places (owner_id, kind, name, lat, lng) VALUES (?, 'farm', 'Farm', 23.1, 53.7)").run(owner).lastInsertRowid);
    const now = Date.now();

    expect(exp.addExperience(v1, place, { title: "Tour", details: "", lang: "en", price: 40, minutes: 60, seats: 3 })).toBeNull();
    const e = exp.addExperience(owner, place, { title: "Tour", details: "", lang: "en", price: 40, minutes: 60, seats: 3 })!;
    expect(exp.addSlot(owner, e, now - 1000)).toBe(false);
    expect(exp.addSlot(owner, e, now + 86_400_000)).toBe(true);
    const slot = exp.experiencesOf(place)[0].slots[0];
    expect(slot.left).toBe(3);

    expect(exp.book(owner, slot.id, 1)).toEqual({ refused: "invalid" });
    const a = exp.book(v1, slot.id, 2);
    expect("code" in a).toBe(true);
    expect(exp.book(v2, slot.id, 2)).toEqual({ refused: "full" });
    expect(exp.experiencesOf(place)[0].slots[0].left).toBe(1);

    const code = (a as { code: string }).code;
    expect(exp.checkIn(v2, code)).toBeNull();
    expect(exp.cancel(v2, code)).toBeNull();
    expect(exp.checkIn(owner, code)?.visitor_id).toBe(v1);
    expect(exp.ticketByCode(code)?.status).toBe("checkedin");
    expect(exp.cancel(v1, code)).toBeNull();

    const b = exp.book(v2, slot.id, 1) as { code: string };
    expect(exp.cancel(v2, b.code)?.status).toBe("booked");
    expect(exp.ticketByCode(b.code)?.status).toBe("cancelled");
    expect(exp.ticketsOfVisitor(v2)).toHaveLength(1);
    expect(exp.ticketsForOwner(owner)).toHaveLength(2);
  });
});
