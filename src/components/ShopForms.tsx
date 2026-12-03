"use client";

import { useActionState, useState } from "react";
import { addProduct, createShop } from "@/app/actions";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./Icon";

export function CreateShopForm({ t }: { t: Messages }) {
  const [state, action, pending] = useActionState(createShop, undefined);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [posMsg, setPosMsg] = useState<string | null>(null);
  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setPosMsg(t.place.pinSaved); },
      () => setPosMsg(t.place.pinFailed),
    );
  return (
    <form action={action} className="card space-y-4 p-4">
      <h3 className="text-lg font-bold">{t.me.createShop}</h3>
      <div>
        <label htmlFor="shop-name" className="label">{t.me.shopName}</label>
        <input id="shop-name" name="name" required maxLength={60} className="field" dir="auto" />
      </div>
      <div>
        <label htmlFor="shop-kind" className="label">{t.me.shopKind}</label>
        <select id="shop-kind" name="kind" className="field" defaultValue="shop">
          {(["shop", "farm", "kitchen", "stall"] as const).map((k) => <option key={k} value={k}>{t.kinds[k]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="shop-story" className="label">{t.me.shopStory}</label>
        <textarea id="shop-story" name="story" maxLength={600} rows={3} className="field py-3" dir="auto" />
      </div>
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <button type="button" onClick={locate} className="btn-quiet w-full"><Icon name="pin" size={18} /> {t.me.shopLocation}</button>
      {posMsg && <p role="status" className="text-sm text-ink-2">{posMsg}</p>}
      {state?.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{t.app.save}</button>
    </form>
  );
}

export function AddProductForm({ t, placeId }: { t: Messages; placeId: number }) {
  const [state, action, pending] = useActionState(addProduct, undefined);
  return (
    <form action={action} className="mt-3 grid grid-cols-[1fr_6.5rem] gap-2">
      <input type="hidden" name="placeId" value={placeId} />
      <label className="sr-only" htmlFor={`pn-${placeId}`}>{t.me.productName}</label>
      <input id={`pn-${placeId}`} name="name" required maxLength={60} placeholder={t.me.productName} className="field" dir="auto" />
      <label className="sr-only" htmlFor={`pp-${placeId}`}>{t.me.productPrice}</label>
      <input id={`pp-${placeId}`} name="price" type="number" inputMode="numeric" min={1} max={100000} required placeholder={t.me.productPrice} className="field" />
      {state?.error && <p role="alert" className="col-span-2 text-sm font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-quiet col-span-2"><Icon name="plus" size={18} /> {t.me.addProduct}</button>
    </form>
  );
}
