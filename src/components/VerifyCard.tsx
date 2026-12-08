"use client";

import { useState, useTransition } from "react";
import { startPhoneCheck } from "@/app/actions";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./Icon";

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
      <p className="text-sm text-ink-2">{t.profile.whyVerify}</p>
      {msg && <p role="status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${result === "ok" ? "bg-palm/10 text-palm" : "bg-dune/15 text-dune"}`}>{msg}</p>}
      {showId && (idVerified ? (
        <p className="font-semibold text-palm">✓ {t.rating.verifiedId}</p>
      ) : (
        <div>
          {/* A plain link: the browser must leave the app for the UAE PASS page. */}
          <a href="/api/uaepass/start" className="btn w-full border border-black bg-white font-bold text-black"><Icon name="id" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.profile.verifyId}</a>
          <p className="mt-1 text-xs text-ink-2">{t.profile.idHint}</p>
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
            <Icon name="chat" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.profile.verifyPhone}
          </button>
          <p className="mt-1 text-xs text-ink-2">{waiting ? t.profile.waWaiting : t.profile.waHint}</p>
        </div>
      ) : null}
    </div>
  );
}
