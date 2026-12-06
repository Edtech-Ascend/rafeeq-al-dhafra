import { createPublicKey, verify } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
});

describe("phone notifications", () => {
  it("signs a VAPID token the push service can check with our public key", async () => {
    const { publicKey, vapidAuth } = await import("@/lib/server/push");
    const auth = vapidAuth("https://fcm.googleapis.com/fcm/send/abc", 1_700_000_000_000);
    const [, jwt, k] = auth.match(/^vapid t=([^,]+), k=(.+)$/)!;
    expect(k).toBe(publicKey());
    const [h, p, s] = jwt.split(".");
    expect(JSON.parse(Buffer.from(p, "base64url").toString())).toMatchObject({ aud: "https://fcm.googleapis.com", exp: 1_700_000_000 + 43200 });
    const raw = Buffer.from(k, "base64url");
    const pub = createPublicKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1, 33).toString("base64url"), y: raw.subarray(33).toString("base64url") }, format: "jwk" });
    expect(verify("sha256", Buffer.from(`${h}.${p}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))).toBe(true);
  });

  it("keeps the same key across restarts and only accepts real push services", async () => {
    const { publicKey, validEndpoint } = await import("@/lib/server/push");
    const { db } = await import("@/lib/server/db");
    expect(db().prepare("SELECT COUNT(*) AS n FROM server_keys").get()).toEqual({ n: 1 });
    expect(publicKey()).toHaveLength(87);
    expect(validEndpoint("https://fcm.googleapis.com/fcm/send/x")).toBe(true);
    expect(validEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(validEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(validEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(validEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(validEndpoint("https://evilgoogleapis.com/x")).toBe(false);
  });
});
