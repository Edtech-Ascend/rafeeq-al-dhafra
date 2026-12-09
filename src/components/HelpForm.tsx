"use client";

import { useActionState, useState } from "react";
import { askHelp } from "@/app/actions";
import type { LatLng } from "@/lib/geo";
import { type HelpKind } from "@/lib/help";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./Icon";
import { LocationPicker } from "./LocationPicker";

export function HelpForm({ t, kind }: { t: Messages; kind: HelpKind }) {
  const [state, action, pending] = useActionState(askHelp, undefined);
  const [pos, setPos] = useState<LatLng | null>(null);
  return (
    <form action={action} className="card space-y-4 p-4" data-testid="help-form">
      <input type="hidden" name="kind" value={kind} />
      <p className="flex items-center gap-2 text-lg font-bold">{t.help[kind]}</p>
      <div>
        <label htmlFor="help-note" className="label">{t.help.note}</label>
        <textarea id="help-note" name="note" maxLength={500} rows={3} required={kind === "other"} className="field py-3" dir="auto" />
      </div>
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer font-semibold">{t.help.where}</summary>
        <div className="mt-3"><LocationPicker t={t} value={pos} onChange={setPos} /></div>
      </details>
      {state?.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? t.app.loading : t.help.send}</button>
    </form>
  );
}
