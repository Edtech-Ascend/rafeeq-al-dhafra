import { describe, expect, it } from "vitest";
import { parseQuery, textMatches } from "@/lib/search";

describe("map search", () => {
  it("understands 'shop open near me'", () => {
    const q = parseQuery("shop open near me");
    expect(q.cats).toContain("shop");
    expect(q.kinds).toContain("shop");
    expect(q).toMatchObject({ near: true, open: true, words: [] });
  });

  it("understands Arabic and Gulf words", () => {
    expect(parseQuery("أقرب مسجد").cats).toEqual(["mosque"]);
    expect(parseQuery("ابغى مطعم مفتوح").cats).toEqual(["food"]);
    expect(parseQuery("مزرعة تمور").kinds).toEqual(["farm"]);
    expect(parseQuery("المسجد").cats).toEqual(["mosque"]);
  });

  it("uses the English translation for other languages", () => {
    const q = parseQuery("ریستوران", "restaurant");
    expect(q.cats).toEqual(["food"]);
    expect(q.words).toEqual([]);
    expect(parseQuery("لیوا کھجور", "Liwa dates").words).toContain("liwa");
  });

  it("keeps names to match against places", () => {
    const q = parseQuery("dates farm Liwa");
    expect(q.kinds).toEqual(["farm"]);
    expect(q.words).toEqual(["liwa"]);
    expect(textMatches("Liwa Oasis", q.words)).toBe(true);
    expect(parseQuery("toilets").cats).toEqual(["toilets"]);
  });
});
