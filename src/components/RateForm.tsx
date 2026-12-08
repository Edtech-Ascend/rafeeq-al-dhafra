"use client";

import { useState, useTransition } from "react";
import { rate } from "@/app/actions";
import { STAR_FACES } from "@/lib/ratings";
import { Icon } from "./Icon";

type Labels = { rateTitle: string; rateHint: string; ratePlaceholder: string; rateSend: string; thanks: string; stars: string[] };

/** Big, friendly stars after a finished order or help request. */
export function RateForm({ source, id, name, labels }: { source: "order" | "help"; id: number; name: string; labels: Labels }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done) return <p role="status" className="rounded-xl bg-palm/10 p-3 text-center font-semibold text-palm"><Icon name="check" size={18} className="inline-block shrink-0 align-[-4px]" /> {labels.thanks}</p>;

  return (
    <div className="space-y-2 rounded-xl border border-dune/40 bg-dune/5 p-3" data-testid="rate-form">
      <p className="font-bold" dir="auto">{labels.rateTitle.replace("{name}", name)}</p>
      <p className="text-xs text-ink-2">{labels.rateHint}</p>
      <div className="flex justify-between gap-1" role="radiogroup" aria-label={labels.rateTitle.replace("{name}", name)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={labels.stars[n - 1]} onClick={() => setStars(n)}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center rounded-xl text-2xl transition ${n <= stars ? "bg-dune/20 scale-105" : "bg-surface hover:bg-dune/10"}`}>
            <span aria-hidden="true">{n <= stars ? "★" : "☆"}</span>
          </button>
        ))}
      </div>
      {stars > 0 && <p className="text-center text-sm font-semibold">{STAR_FACES[stars - 1]} {labels.stars[stars - 1]}</p>}
      {stars > 0 && (
        <>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} placeholder={labels.ratePlaceholder} className="field py-2 text-sm" dir="auto" />
          <button type="button" disabled={pending} className="btn-primary w-full"
            onClick={() => start(async () => { if (await rate({ source, id, stars, text })) setDone(true); })}>
            {labels.rateSend}
          </button>
        </>
      )}
    </div>
  );
}
