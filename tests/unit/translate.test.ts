import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
});

describe("translate", () => {
  it("returns the same text for the same language", async () => {
    const { translate } = await import("@/lib/server/translate");
    expect(await translate("hello", "en", "en")).toEqual({ text: "hello", ok: true });
  });

  it("shows the original and ok=false when no translator is configured", async () => {
    delete process.env.TRANSLATOR;
    delete process.env.ANTHROPIC_API_KEY;
    const { translate } = await import("@/lib/server/translate");
    expect(await translate("مرحبا", "ar", "en")).toEqual({ text: "مرحبا", ok: false });
  });

  it("translates with the mock and caches the result", async () => {
    process.env.TRANSLATOR = "mock";
    const { translate } = await import("@/lib/server/translate");
    const { db } = await import("@/lib/server/db");
    expect(await translate("مرحبا", "ar", "ru")).toEqual({ text: "[ru] مرحبا", ok: true });
    await translate("مرحبا", "ar", "ru");
    const { n } = db().prepare("SELECT COUNT(*) AS n FROM translations").get() as { n: number };
    expect(n).toBe(1);
  });

  it("finds the free server's code for each language", async () => {
    const { pickLibreCode } = await import("@/lib/server/translate");
    const codes = ["en", "ar", "zh-Hans", "zt"];
    expect(pickLibreCode(codes, "ar")).toBe("ar");
    expect(pickLibreCode(codes, "zh")).toBe("zh-Hans");
    expect(pickLibreCode(codes, "ml")).toBeNull();
  });
});

describe("local Jais model", () => {
  it("only reads Arabic; Arabic output always comes from the free translator (fusha)", async () => {
    const { localForArabic } = await import("@/lib/server/translate");
    process.env.LOCAL_AI_URL = "http://jais.test/v1";
    expect(localForArabic("ar", "en")).toBe(true);
    expect(localForArabic("ar", "fr")).toBe(true);
    expect(localForArabic("en", "ar")).toBe(false);
    expect(localForArabic("fr", "ar")).toBe(false);
    expect(localForArabic("en", "fr")).toBe(false);
    delete process.env.LOCAL_AI_URL;
    expect(localForArabic("ar", "en")).toBe(false);
  });

  it("keeps only the translation, not the model's note", async () => {
    const { cleanLocal } = await import("@/lib/server/translate");
    expect(cleanLocal("I want to go to the desert tomorrow.\n\nNote: البر means desert.")).toBe("I want to go to the desert tomorrow.");
    expect(cleanLocal("«مرحبا»")).toBe("مرحبا");
  });

  it("falls back to the free translator when the machine is off", async () => {
    const { translate } = await import("@/lib/server/translate");
    delete process.env.TRANSLATOR;
    process.env.LOCAL_AI_URL = "http://127.0.0.1:9/v1";
    process.env.LIBRETRANSLATE_URL = "http://lt.test/";
    const real = globalThis.fetch;
    globalThis.fetch = (async (u: string | URL) => {
      const url = String(u);
      if (url.startsWith("http://127.0.0.1:9")) throw new Error("ECONNREFUSED");
      if (url.endsWith("/languages")) return new Response(JSON.stringify([{ code: "ar" }, { code: "en" }]));
      return new Response(JSON.stringify({ translatedText: "free result" }));
    }) as typeof fetch;
    try {
      expect(await translate("وين البر؟", "ar", "en")).toEqual({ text: "free result", ok: true });
    } finally {
      globalThis.fetch = real;
      delete process.env.LOCAL_AI_URL;
      delete process.env.LIBRETRANSLATE_URL;
    }
  });
});

describe("freeSteps (Malayalam and Tamil through IndicTrans2)", () => {
  let freeSteps: typeof import("@/lib/server/translate").freeSteps;
  beforeAll(async () => ({ freeSteps } = await import("@/lib/server/translate")));
  it("goes straight when no Indic service or no ml/ta", () => {
    expect(freeSteps("fr", "ml", false)).toEqual([{ from: "fr", to: "ml", via: "libre" }]);
    expect(freeSteps("fr", "de", true)).toEqual([{ from: "fr", to: "de", via: "libre" }]);
  });
  it("uses IndicTrans2 directly to or from English", () => {
    expect(freeSteps("en", "ta", true)).toEqual([{ from: "en", to: "ta", via: "indic" }]);
    expect(freeSteps("ml", "en", true)).toEqual([{ from: "ml", to: "en", via: "indic" }]);
  });
  it("goes through English for other pairs", () => {
    expect(freeSteps("ar", "ml", true)).toEqual([{ from: "ar", to: "en", via: "libre" }, { from: "en", to: "ml", via: "indic" }]);
    expect(freeSteps("ta", "ml", true)).toEqual([{ from: "ta", to: "en", via: "indic" }, { from: "en", to: "ml", via: "indic" }]);
  });
});

describe("translation, not an answer", () => {
  it("spots a chat model that answered instead of translating", async () => {
    const { looksLikeAnswer } = await import("@/lib/server/translate");
    expect(looksLikeAnswer("What's your name", "اسمي")).toBe(true);
    expect(looksLikeAnswer("Can you help me?", "أكيد أقدر أساعدك. كيف أقدر أساعدك بالضبط؟ (Akeed aqdar asaa'idak)")).toBe(true);
    expect(looksLikeAnswer("ما اسمك", "My name is Ali.")).toBe(true);
    expect(looksLikeAnswer("What's your name", "شو اسمك؟")).toBe(false);
    expect(looksLikeAnswer("وين المسجد؟", "Where is the mosque?")).toBe(false);
    expect(looksLikeAnswer("I want to go to the desert tomorrow.", "أبي أروح البر باچر.")).toBe(false);
  });
  it("keeps one mark at the end", async () => {
    const { tidyEnd } = await import("@/lib/server/translate");
    expect(tidyEnd("ما اسمك؟?")).toBe("ما اسمك؟");
    expect(tidyEnd("Where is the mosque?.")).toBe("Where is the mosque?");
    expect(tidyEnd("Hello.")).toBe("Hello.");
  });
});

describe("free translator sentences", () => {
  it("splits a message into sentences with their end marks", async () => {
    const { splitSentences } = await import("@/lib/server/translate");
    expect(splitSentences("شو اخبارك؟ شو امورك؟ شو مسوي؟ وين صار الحين؟")).toEqual(["شو اخبارك؟", "شو امورك؟", "شو مسوي؟", "وين صار الحين؟"]);
    expect(splitSentences("Hello. How are you?\nSee you!")).toEqual(["Hello.", "How are you?", "See you!"]);
    expect(splitSentences("no mark at the end")).toEqual(["no mark at the end"]);
    expect(splitSentences("Dates 3.5 AED a box.")).toEqual(["Dates 3.5 AED a box."]);
  });
});
