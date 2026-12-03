import { describe, expect, it } from "vitest";
import { fmt, getMessages } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { dirOf, isLang, LANGUAGES } from "@/lib/i18n/languages";

describe("i18n", () => {
  it("has 15 languages with RTL for Arabic, Urdu and Persian", () => {
    expect(LANGUAGES).toHaveLength(15);
    expect(LANGUAGES.filter((l) => l.dir === "rtl").map((l) => l.code).sort()).toEqual(["ar", "fa", "ur"]);
    expect(dirOf("en")).toBe("ltr");
  });
  it("validates language codes", () => {
    expect(isLang("ar")).toBe(true);
    expect(isLang("xx")).toBe(false);
    expect(isLang(undefined)).toBe(false);
  });
  it("falls back to English for missing strings", () => {
    for (const l of LANGUAGES) {
      const m = getMessages(l.code);
      expect(m.tabs.home.length).toBeGreaterThan(0);
      expect(Object.keys(m.place)).toEqual(Object.keys(en.place));
    }
  });
  it("uses Arabic strings for Arabic", () => {
    expect(getMessages("ar").tabs.home).toBe("الرئيسية");
  });
  it("fills placeholders and leaves unknown ones", () => {
    expect(fmt("AED {amount}", { amount: 35 })).toBe("AED 35");
    expect(fmt("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
});

describe("translated UI", () => {
  it("every language has its own welcome screen and tab names", () => {
    for (const l of LANGUAGES.filter((x) => x.code !== "en")) {
      const m = getMessages(l.code);
      expect(m.welcome.title, l.code).not.toBe(en.welcome.title);
      expect(m.place.sendOrder, l.code).not.toBe(en.place.sendOrder);
      expect(m.sos.title, l.code).not.toBe(en.sos.title);
    }
  });
  it("keeps placeholders in every translation", () => {
    for (const l of LANGUAGES) {
      const m = getMessages(l.code);
      expect(m.app.aed, l.code).toContain("{amount}");
      expect(m.app.prepareCash, l.code).toContain("{amount}");
      expect(m.chat.translated, l.code).toContain("{lang}");
    }
  });
});
