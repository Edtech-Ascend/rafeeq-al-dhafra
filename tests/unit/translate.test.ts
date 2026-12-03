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
