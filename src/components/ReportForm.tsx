"use client";

import { useActionState } from "react";
import { report, type FormState } from "@/app/actions";
import type { Messages } from "@/lib/i18n";
import type { ReportKind } from "@/lib/trust";
import { Icon } from "./Icon";

/** A small "Report" box that opens in place. */
export function ReportForm({ t, kinds, next, targetId, placeId, chatId }: {
  t: Messages; kinds: ReportKind[]; next: string; targetId?: number; placeId?: number; chatId?: number;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(report, undefined);
  if (state?.fields?.sent) return <p role="status" className="text-sm font-semibold text-palm">✓ {t.trust.reportSent}</p>;
  return (
    <details className="text-sm" data-testid="report">
      <summary className="cursor-pointer font-semibold text-danger"><Icon name="flag" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.trust.report}</summary>
      <form action={action} className="card mt-2 space-y-2 p-3">
        <p className="font-bold">{t.trust.reportTitle}</p>
        <input type="hidden" name="next" value={next} />
        {targetId && <input type="hidden" name="targetId" value={targetId} />}
        {placeId && <input type="hidden" name="placeId" value={placeId} />}
        {chatId && <input type="hidden" name="chatId" value={chatId} />}
        <select name="kind" className="field" defaultValue={kinds[0]} aria-label={t.trust.reportTitle}>
          {kinds.map((k) => <option key={k} value={k}>{t.trust[`kind_${k}`]}</option>)}
        </select>
        <textarea name="note" maxLength={500} rows={2} className="field" placeholder={t.trust.reportNote} />
        {state?.error && <p role="alert" className="text-danger">{state.error}</p>}
        <button type="submit" disabled={pending} className="btn-quiet w-full">{t.trust.reportSend}</button>
      </form>
    </details>
  );
}
