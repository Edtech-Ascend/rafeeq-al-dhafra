import { createHmac } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
  process.env.WHATSAPP_NUMBER = "971500000000";
  process.env.WHATSAPP_VERIFY_TOKEN = "t";
  process.env.WHATSAPP_APP_SECRET = "s3cret";
});

describe("WhatsApp phone check", () => {
  it("matches local and international forms of the same number", async () => {
    const { samePhone } = await import("@/lib/server/whatsapp");
    expect(samePhone("0501234567", "971501234567")).toBe(true);
    expect(samePhone("0501234567", "971501234568")).toBe(false);
  });

  it("verifies only the right code from the right phone, once", async () => {
    const { newPhoneCheck, handleIncoming } = await import("@/lib/server/whatsapp");
    const { db } = await import("@/lib/server/db");
    const id = Number(db().prepare("INSERT INTO users (name, phone, pin_hash) VALUES ('A', '0501234567', 'x')").run().lastInsertRowid);
    const { code, link } = newPhoneCheck(id);
    expect(link).toContain("wa.me/971500000000");
    expect(handleIncoming("971509999999", `Rafeeq ${code}`)).toBeNull(); // someone else's phone
    expect(handleIncoming("971501234567", `Rafeeq ${code}`)).toBe(id);
    expect(handleIncoming("971501234567", `Rafeeq ${code}`)).toBeNull(); // used
    const { phone_verified } = db().prepare("SELECT phone_verified FROM users WHERE id = ?").get(id) as { phone_verified: number };
    expect(phone_verified).toBe(1);
  });

  it("accepts only messages signed by Meta", async () => {
    const { validSignature } = await import("@/lib/server/whatsapp");
    const body = '{"entry":[]}';
    const sig = "sha256=" + createHmac("sha256", "s3cret").update(body).digest("hex");
    expect(validSignature(body, sig)).toBe(true);
    expect(validSignature(body, "sha256=00")).toBe(false);
  });
});

describe("UAE PASS", () => {
  it("only SOP2/SOP3 accounts count as ID-verified", async () => {
    const { whatIsVerified } = await import("@/lib/server/uaepass");
    expect(whatIsVerified({ userType: "SOP1", mobile: "971501234567" }, "0501234567")).toEqual({ idVerified: false, phoneMatches: true });
    expect(whatIsVerified({ userType: "SOP3", mobile: "971509999999" }, "0501234567")).toEqual({ idVerified: true, phoneMatches: false });
  });

  it("uses the public staging test client unless production is set", async () => {
    const { uaepassConfig, authorizeUrl } = await import("@/lib/server/uaepass");
    expect(uaepassConfig()).toMatchObject({ enabled: true, staging: true, clientId: "sandbox_stage" });
    expect(authorizeUrl("https://x/cb", "st", "ar")).toMatch(/^https:\/\/stg-id\.uaepass\.ae\/idshub\/authorize\?.*state=st.*ui_locales=ar/);
  });
});
