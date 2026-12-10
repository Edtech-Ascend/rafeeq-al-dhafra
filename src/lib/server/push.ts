import { createPrivateKey, generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import { db } from "./db";

// Phone notifications with the Web Push standard (RFC 8030 + VAPID, RFC 8292).
// We send an empty push; the service worker then asks the site what is new.
// No payload means no message text leaves the server and no extra library is needed.

let key: { priv: KeyObject; pub: string } | null = null;

/** The server's signing key, made once and kept in the database. */
function vapid() {
  if (key) return key;
  const row = db().prepare("SELECT value FROM server_keys WHERE name = 'vapid'").get() as { value: string } | undefined;
  let pem = row?.value;
  if (!pem) {
    pem = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    db().prepare("INSERT OR IGNORE INTO server_keys (name, value) VALUES ('vapid', ?)").run(pem);
    pem = (db().prepare("SELECT value FROM server_keys WHERE name = 'vapid'").get() as { value: string }).value;
  }
  const priv = createPrivateKey(pem);
  const jwk = priv.export({ format: "jwk" });
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]);
  key = { priv, pub: raw.toString("base64url") };
  return key;
}

export const publicKey = () => vapid().pub;

/** Signed token that proves to the push service that the push comes from us. */
export function vapidAuth(endpoint: string, now = Date.now()) {
  const { priv, pub } = vapid();
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${enc({ typ: "JWT", alg: "ES256" })}.${enc({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 3600,
    sub: process.env.PUBLIC_URL || "https://rafeeq.ascendinnovations.io",
  })}`;
  const sig = sign("sha256", Buffer.from(body), { key: priv, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `vapid t=${body}.${sig}, k=${pub}`;
}

/** Only real push services over https; stops the server being used to call other addresses. */
export function validEndpoint(e: unknown): e is string {
  if (typeof e !== "string" || e.length > 1000) return false;
  try {
    const u = new URL(e);
    return u.protocol === "https:" && /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|push\.apple\.com|notify\.windows\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

export function subscribe(userId: number, endpoint: string) {
  db().prepare("INSERT INTO push_subs (endpoint, user_id) VALUES (?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id").run(endpoint, userId);
}

export function unsubscribe(endpoint: string) {
  db().prepare("DELETE FROM push_subs WHERE endpoint = ?").run(endpoint);
}

export const phonesOf = (userId: number) =>
  (db().prepare("SELECT COUNT(*) AS n FROM push_subs WHERE user_id = ?").get(userId) as { n: number }).n;

/**
 * Wake every phone of this person. Never throws; dead subscriptions are removed.
 * Returns how many phones have alerts on and how many the push service accepted.
 */
export async function notify(userId: number): Promise<{ phones: number; delivered: number }> {
  const subs = db().prepare("SELECT endpoint FROM push_subs WHERE user_id = ?").all(userId) as { endpoint: string }[];
  if (process.env.PUSH === "off") return { phones: subs.length, delivered: 0 };
  let delivered = 0;
  await Promise.all(
    subs.map(async ({ endpoint }) => {
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: vapidAuth(endpoint), TTL: "3600", Urgency: "high", "Content-Length": "0" },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) delivered++;
        else if (res.status === 404 || res.status === 410) unsubscribe(endpoint);
        else console.warn(`push ${res.status} ${new URL(endpoint).hostname}`);
      } catch {
        // Push service unreachable: try again on the next message.
      }
    }),
  );
  return { phones: subs.length, delivered };
}
