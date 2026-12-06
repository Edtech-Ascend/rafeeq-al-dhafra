import { describe, expect, it } from "vitest";
import fixture from "../fixtures/overpass-sample.json";
import { categorize, gridCluster, overpassQuery, parseOverpass, poiName } from "@/lib/pois";

describe("pois from OpenStreetMap", () => {
  it("sorts OSM tags into the categories visitors need", () => {
    expect(categorize({ amenity: "place_of_worship", religion: "muslim" })).toBe("mosque");
    expect(categorize({ amenity: "place_of_worship", religion: "christian" })).toBeNull();
    expect(categorize({ amenity: "bank", atm: "yes" })).toBe("atm");
    expect(categorize({ amenity: "bank" })).toBeNull();
    expect(categorize({ amenity: "cafe" })).toBe("food");
    expect(categorize({ historic: "fort" })).toBe("heritage");
    expect(categorize({ shop: "supermarket" })).toBe("shop");
  });

  it("reads nodes and ways (by their centre) and skips the rest", () => {
    const pois = parseOverpass(fixture as Parameters<typeof parseOverpass>[0]);
    expect(pois.map((p) => p.cat)).toEqual(["mosque", "atm", "fuel", "toilets"]);
    expect(pois[2]).toMatchObject({ id: "w1003", lat: 23.141, lng: 53.788 });
  });

  it("shows the name in the visitor's language", () => {
    const p = { name: "Test Mosque", nameAr: "مسجد الاختبار", nameEn: "" };
    expect(poiName(p, "ar")).toBe("مسجد الاختبار");
    expect(poiName(p, "ru")).toBe("Test Mosque");
  });

  it("asks only for the Al Dhafra area", () => {
    expect(overpassQuery()).toContain("(22.6,51.5,24.3,54.4)");
  });

  it("keeps only places in and around Al Dhafra", async () => {
    const { inAlDhafra } = await import("@/lib/pois");
    expect(inAlDhafra(23.65, 53.7)).toBe(true); // Madinat Zayed
    expect(inAlDhafra(23.13, 53.79)).toBe(true); // Liwa
    expect(inAlDhafra(24.09, 52.73)).toBe(true); // Ruwais
    expect(inAlDhafra(24.02, 51.75)).toBe(true); // Sila
    expect(inAlDhafra(24.45, 54.38)).toBe(false); // Abu Dhabi city
    expect(inAlDhafra(22.7, 52.0)).toBe(false); // Saudi Arabia
    expect(inAlDhafra(24.2, 55.7)).toBe(false); // Al Ain
    expect(inAlDhafra(24.03, 51.77)).toBe(true); // Sila
    expect(inAlDhafra(24.1, 53.45)).toBe(true); // Mirfa
    expect(inAlDhafra(24.517, 52.317)).toBe(true); // Dalma Island
    expect(inAlDhafra(24.333, 52.6)).toBe(true); // Sir Bani Yas
    expect(inAlDhafra(22.97, 54.3)).toBe(true); // Hameem
  });

  it("groups pins that sit close on screen into one bubble", () => {
    const pts = [{ x: 1, y: 1 }, { x: 10, y: 20 }, { x: 100, y: 5 }];
    const groups = gridCluster(pts, (p) => p, 50);
    expect(groups.map((g) => g.length).sort()).toEqual([1, 2]);
  });
});
