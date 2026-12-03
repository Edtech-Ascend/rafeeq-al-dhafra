import { describe, expect, it } from "vitest";
import { hashPin, hashToken, normalizePhone, PIN_RE, verifyPin } from "@/lib/server/pin";

describe("PIN hashing", () => {
  it("verifies the right PIN and rejects a wrong one", () => {
    const h = hashPin("4821");
    expect(h).not.toContain("4821");
    expect(verifyPin("4821", h)).toBe(true);
    expect(verifyPin("4822", h)).toBe(false);
  });
  it("rejects a malformed stored hash", () => {
    expect(verifyPin("1234", "plain")).toBe(false);
  });
  it("salts every hash", () => {
    expect(hashPin("1234")).not.toBe(hashPin("1234"));
  });
  it("hashes tokens deterministically", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });
  it("accepts 4 to 6 digit PINs only", () => {
    expect(PIN_RE.test("1234")).toBe(true);
    expect(PIN_RE.test("123456")).toBe(true);
    expect(PIN_RE.test("123")).toBe(false);
    expect(PIN_RE.test("12a4")).toBe(false);
  });
});

describe("normalizePhone", () => {
  it("turns UAE international forms into local form", () => {
    expect(normalizePhone("+971 50 123 4567")).toBe("0501234567");
    expect(normalizePhone("00971501234567")).toBe("0501234567");
    expect(normalizePhone("050-123-4567")).toBe("0501234567");
  });
  it("rejects too short numbers", () => {
    expect(normalizePhone("12345")).toBeNull();
  });
});
