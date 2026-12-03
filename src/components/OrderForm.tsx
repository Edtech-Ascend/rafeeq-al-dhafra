"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { placeOrder } from "@/app/actions";
import { fmt, type Messages } from "@/lib/i18n";
import { Icon } from "./Icon";

type Product = { id: number; name: string; price_aed: number; icon: string };

export function OrderForm({ t, placeId, products, signedIn }: { t: Messages; placeId: number; products: Product[]; signedIn: boolean }) {
  const router = useRouter();
  const [qty, setQty] = useState<Record<number, number>>({});
  const [note, setNote] = useState("");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [posMsg, setPosMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sent" | "error">("idle");
  const [pending, start] = useTransition();

  const total = products.reduce((s, p) => s + (qty[p.id] ?? 0) * p.price_aed, 0);
  const lines = Object.entries(qty).filter(([, q]) => q > 0).map(([id, q]) => ({ productId: Number(id), qty: q }));
  const change = (id: number, d: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(99, (q[id] ?? 0) + d)) }));

  function share() {
    if (!navigator.geolocation) return setPosMsg(t.place.pinFailed);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setPosMsg(t.place.pinSaved); },
      () => setPosMsg(t.place.pinFailed),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function send() {
    if (!signedIn) return router.push(`/signin?next=/places/${placeId}`);
    start(async () => {
      const r = await placeOrder({ placeId, lines, note, lat: pos?.lat ?? null, lng: pos?.lng ?? null });
      if (r.ok) { setStatus("sent"); setQty({}); setNote(""); }
      else if (r.reason === "auth") router.push(`/signin?next=/places/${placeId}`);
      else setStatus("error");
    });
  }

  if (status === "sent") {
    return (
      <div role="status" className="card border-palm p-4">
        <p className="flex items-center gap-2 font-semibold text-palm"><Icon name="check" /> {t.place.orderSent}</p>
        <a href="/bookings" className="btn-quiet mt-3 w-full">{t.orders.title}</a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {products.map((p) => {
          const q = qty[p.id] ?? 0;
          return (
            <li key={p.id} className="card flex items-center gap-3 p-3">
              <span aria-hidden="true" className="text-2xl">{p.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold" dir="auto">{p.name}</span>
                <span className="block text-sm text-ink-2">{fmt(t.app.aed, { amount: p.price_aed })}</span>
              </span>
              {q === 0 ? (
                <button type="button" onClick={() => change(p.id, 1)} className="btn-quiet min-h-11 px-4" aria-label={`${t.place.add}: ${p.name}`}>
                  <Icon name="plus" size={18} /> {t.place.add}
                </button>
              ) : (
                <span className="flex items-center gap-1">
                  <button type="button" onClick={() => change(p.id, -1)} className="btn-quiet size-11 px-0" aria-label={`${t.place.remove}: ${p.name}`}><Icon name="minus" size={18} /></button>
                  <output className="w-8 text-center text-lg font-bold" aria-live="polite">{q}</output>
                  <button type="button" onClick={() => change(p.id, 1)} className="btn-quiet size-11 px-0" aria-label={`${t.place.add}: ${p.name}`}><Icon name="plus" size={18} /></button>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="card space-y-3 p-4">
        <h3 className="font-bold">{t.place.list}</h3>
        {total === 0 ? (
          <p className="text-sm text-ink-2">{t.place.listEmpty}</p>
        ) : (
          <>
            <p className="flex justify-between text-lg font-bold">
              <span>{t.place.total}</span>
              <span>{fmt(t.app.aed, { amount: total })}</span>
            </p>
            <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm font-semibold">{fmt(t.app.prepareCash, { amount: total })}</p>
            <label htmlFor="note" className="label">{t.place.note}</label>
            <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="field py-3" />
            <button type="button" onClick={share} className="btn-quiet w-full"><Icon name="pin" size={18} /> {t.place.usePin}</button>
            {posMsg && <p className="text-sm text-ink-2" role="status">{posMsg}</p>}
            {status === "error" && <p role="alert" className="text-sm font-semibold text-danger">{t.app.error}</p>}
            <button type="button" onClick={send} disabled={pending || lines.length === 0} className="btn-primary w-full">
              {pending ? t.app.loading : t.place.sendOrder}
            </button>
          </>
        )}
        <p className="text-xs text-ink-2">{t.app.cashNote}</p>
      </div>
    </div>
  );
}
