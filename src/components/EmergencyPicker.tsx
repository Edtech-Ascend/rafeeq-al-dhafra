"use client";

import { useState } from "react";
import { fmt, type Messages } from "@/lib/i18n";
import { SITUATION_ICON, SITUATION_NUMBERS, SITUATIONS, type Situation } from "@/lib/emergency";
import { failMessage, locate } from "@/lib/locate";
import { Icon } from "./Icon";

type Sos = Messages["sos"];
type SayKey = `say_${Situation}`;

/** "What happened?" → the right number, a sentence to say, and your location to read out. */
export function EmergencyPicker({ t, ar, en, lang, loc: locT }: { t: Sos; ar: Sos; en: Sos; lang: string; loc: Messages["loc"] }) {
  const [picked, setPicked] = useState<Situation | null>(null);
  const [loc, setLoc] = useState<string | null>(null);
  const [locFailed, setLocFailed] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);

  function showLocation() {
    setLocFailed(null);
    setFinding(true);
    locate()
      .then((p) => setLoc(`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`))
      .catch((e) => setLocFailed(failMessage(e, locT)))
      .finally(() => setFinding(false));
  }

  if (!picked) {
    return (
      <ul className="grid grid-cols-1 gap-2" data-testid="situations">
        {SITUATIONS.map((s) => (
          <li key={s}>
            <button type="button" onClick={() => setPicked(s)} className="card flex min-h-16 w-full items-center gap-3 px-4 text-start">
              <span aria-hidden="true" className="text-2xl">{SITUATION_ICON[s]}</span>
              <span className="flex-1 text-lg font-semibold">{t[s]}</span>
              <Icon name="arrow" size={18} flip />
            </button>
          </li>
        ))}
      </ul>
    );
  }

  const [main, ...more] = SITUATION_NUMBERS[picked];
  const say = `say_${picked}` as SayKey;
  const phrases = [t[say], lang !== "ar" ? ar[say] : null, lang !== "en" ? en[say] : null].filter(Boolean) as string[];

  return (
    <div className="space-y-3" data-testid="situation">
      <p className="flex items-center gap-2 text-lg font-bold"><span aria-hidden="true">{SITUATION_ICON[picked]}</span> {t[picked]}</p>
      <a href={`tel:${main.n}`} className="flex min-h-20 items-center justify-center gap-3 rounded-2xl bg-danger text-2xl font-bold text-white transition hover:brightness-110">
        <Icon name="phone" /> <span dir="ltr">{fmt(t.callNow, { n: main.n })}</span>
      </a>
      <p className="text-center text-sm text-ink-2" dir="ltr">{main.who}</p>
      {more.map((m) => (
        <a key={m.n} href={`tel:${m.n}`} className="btn-quiet w-full">
          <Icon name="phone" size={18} /> <span dir="ltr">{m.n} · {m.who}</span>
        </a>
      ))}
      <div className="card space-y-1 p-4">
        <p className="text-sm font-semibold text-ink-2">{t.say}</p>
        {phrases.map((p, i) => <p key={i} className="text-lg" dir="auto">“{p}”</p>)}
      </div>
      <div className="card space-y-2 p-4">
        <p className="text-sm font-semibold text-ink-2">{t.yourLocation}</p>
        {loc ? <p className="text-xl font-bold" dir="ltr" data-testid="my-location">{loc}</p> : (
          <button type="button" onClick={showLocation} disabled={finding} aria-busy={finding} className="btn-quiet w-full"><Icon name="pin" size={18} /> {finding ? locT.finding : t.showLocation}</button>
        )}
        {locFailed && <p role="alert" className="text-sm text-danger">{t.locationFailed} {locFailed}</p>}
      </div>
      <button type="button" onClick={() => setPicked(null)} className="btn-quiet w-full"><Icon name="back" size={18} flip /> {t.back}</button>
    </div>
  );
}
