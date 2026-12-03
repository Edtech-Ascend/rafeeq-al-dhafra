import { describe, expect, it } from "vitest";
import { inUae, isShortMapsLink, parseLocation } from "@/lib/geo";

describe("parseLocation", () => {
  it("reads a Google Maps place link (prefers the pin over the view)", () => {
    const url = "https://www.google.com/maps/place/Liwa/@23.1,53.7,14z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d23.1386!4d53.7872";
    expect(parseLocation(url)).toEqual({ lat: 23.1386, lng: 53.7872 });
  });
  it("reads a map view link", () => {
    expect(parseLocation("https://www.google.com/maps/@22.980287,53.786294,15z")).toEqual({ lat: 22.980287, lng: 53.786294 });
  });
  it("reads query links from Google and Apple", () => {
    expect(parseLocation("https://maps.google.com/?q=23.13861,53.78722")).toEqual({ lat: 23.13861, lng: 53.78722 });
    expect(parseLocation("https://www.google.com/maps/search/?api=1&query=23.1%2C53.7")).toEqual({ lat: 23.1, lng: 53.7 });
    expect(parseLocation("https://maps.apple.com/?ll=23.14,53.79&q=Pin")).toEqual({ lat: 23.14, lng: 53.79 });
  });
  it("reads plain coordinates", () => {
    expect(parseLocation("23.13861, 53.78722")).toEqual({ lat: 23.13861, lng: 53.78722 });
  });
  it("rejects text without coordinates and impossible values", () => {
    expect(parseLocation("Mezairaa")).toBeNull();
    expect(parseLocation("123.5, 53.7")).toBeNull();
  });
});

describe("helpers", () => {
  it("recognises short share links only on Google hosts", () => {
    expect(isShortMapsLink("https://maps.app.goo.gl/abc123")).toBe(true);
    expect(isShortMapsLink("https://goo.gl/maps/abc")).toBe(true);
    expect(isShortMapsLink("https://evil.example/maps.app.goo.gl")).toBe(false);
    expect(isShortMapsLink("http://maps.app.goo.gl/abc")).toBe(false);
  });
  it("knows the UAE box", () => {
    expect(inUae({ lat: 23.13861, lng: 53.78722 })).toBe(true);
    expect(inUae({ lat: 53.78722, lng: 23.13861 })).toBe(false);
  });
});
