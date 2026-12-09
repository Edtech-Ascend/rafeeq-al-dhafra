"use client";

import { useState, useTransition } from "react";
import { startPhoneCheck } from "@/app/actions";
import type { Messages } from "@/lib/i18n";

/** Get verified: UAE PASS for local providers (ID), WhatsApp for everyone (phone). */
export function VerifyCard({ t, idVerified, phoneVerified, showId, showPhone, result }: {
  t: Messages; idVerified: boolean; phoneVerified: boolean; showId: boolean; showPhone: boolean; result: string | null;
}) {
  const [waiting, setWaiting] = useState(false);
  const [pending, start] = useTransition();
  const msg = result ? (t.profile as Record<string, string>)[`verify_${result}`] : null;
  return (
    <div className="card space-y-3 p-4" data-testid="verify">
      <h2 className="text-lg font-bold">{t.profile.verify}</h2>
      {msg && <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${result === "ok" ? "bg-palm/10 text-palm" : "bg-dune/15 text-dune"}`}>{msg}</p>}
      {showId && (idVerified ? (
        <p className="font-semibold text-palm">✓ {t.rating.verifiedId}</p>
      ) : (
        <div>
          {/* A plain link: the browser must leave the app for the UAE PASS page. */}
          <a href="/api/uaepass/start" className="btn w-full border border-black bg-white font-bold text-black" dir="ltr">{t.profile.verifyId}</a>
        </div>
      ))}
      {phoneVerified ? (
        <p className="font-semibold text-palm">✓ {t.rating.verifiedPhone}</p>
      ) : showPhone ? (
        <div>
          <button type="button" disabled={pending} className="btn w-full bg-whatsapp font-bold text-white"
            onClick={() => start(async () => {
              const r = await startPhoneCheck();
              if (r) { setWaiting(true); window.open(r.link, "_blank", "noopener"); }
            })}>
            {t.profile.verifyPhone}
          </button>
          {waiting && <p className="mt-1 text-xs text-ink-2">{t.profile.waWaiting}</p>}
        </div>
      ) : null}
    </div>
  );
}
