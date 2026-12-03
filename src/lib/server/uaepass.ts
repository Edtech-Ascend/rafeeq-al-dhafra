import "server-only";
import { normalizePhone } from "./pin";

// UAE PASS sign-in (OpenID Connect), used to verify a local provider's identity.
// Docs: https://docs.uaepass.ae (endpoints, testing credentials, user account types).
// Staging uses UAE PASS's public test client ("sandbox_stage"), published for proof-of-concept work.
// Production needs our own client from UAE PASS onboarding; set it in the hosting panel only.

const PROD = process.env.UAEPASS_ENV === "production";
const BASE = PROD ? "https://id.uaepass.ae/idshub" : "https://stg-id.uaepass.ae/idshub";

export function uaepassConfig() {
  const clientId = process.env.UAEPASS_CLIENT_ID || (PROD ? "" : "sandbox_stage");
  const clientSecret = process.env.UAEPASS_CLIENT_SECRET || (PROD ? "" : "sandbox_stage");
  return { enabled: !!clientId && !!clientSecret && process.env.UAEPASS !== "off", clientId, clientSecret, staging: !PROD };
}

export function authorizeUrl(redirectUri: string, state: string, lang: string) {
  const { clientId } = uaepassConfig();
  const q = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    scope: "urn:uae:digitalid:profile:general",
    state,
    redirect_uri: redirectUri,
    acr_values: "urn:safelayer:tws:policies:authentication:level:low",
    ui_locales: lang === "ar" ? "ar" : "en",
  });
  return `${BASE}/authorize?${q}`;
}

export type UaePassProfile = { uuid: string; userType: string; mobile: string; fullnameEN: string; fullnameAR: string };

export async function exchangeCode(code: string, redirectUri: string): Promise<UaePassProfile | null> {
  const { clientId, clientSecret } = uaepassConfig();
  const q = new URLSearchParams({ grant_type: "authorization_code", redirect_uri: redirectUri, code });
  const tok = await fetch(`${BASE}/token?${q}`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!tok.ok) return null;
  const { access_token } = (await tok.json()) as { access_token?: string };
  if (!access_token) return null;
  const info = await fetch(`${BASE}/userinfo`, { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10_000) });
  if (!info.ok) return null;
  const u = (await info.json()) as Partial<UaePassProfile>;
  if (!u.uuid) return null;
  return { uuid: u.uuid, userType: u.userType ?? "", mobile: u.mobile ?? "", fullnameEN: u.fullnameEN ?? "", fullnameAR: u.fullnameAR ?? "" };
}

/**
 * What a UAE PASS profile proves (from UAE PASS "User Account Types"):
 * SOP1 = mobile and email checked only; SOP2/SOP3 = Emirates ID verified as well.
 */
export function whatIsVerified(p: Pick<UaePassProfile, "userType" | "mobile">, ourPhone: string) {
  const idVerified = p.userType === "SOP2" || p.userType === "SOP3";
  const phoneMatches = !!p.mobile && normalizePhone(p.mobile) === normalizePhone(ourPhone);
  return { idVerified, phoneMatches };
}
