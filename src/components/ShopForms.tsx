"use client";

import { useActionState, useState } from "react";
import { addProduct, createShop, updatePlaceLocation } from "@/app/actions";
import type { LatLng } from "@/lib/geo";
import type { Messages } from "@/lib/i18n";
import { Icon } from "./Icon";
import { LocationPicker } from "./LocationPicker";

export function CreateShopForm({ t }: { t: Messages }) {
  const [state, action, pending] = useActionState(createShop, undefined);
  const [pos, setPos] = useState<LatLng | null>(null);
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
          {(["shop", "farm", "kitchen", "stall", "camp", "viewpoint"] as const).map((k) => <option key={k} value={k}>{t.kinds[k]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="shop-story" className="label">{t.me.shopStory}</label>
        <textarea id="shop-story" name="story" maxLength={600} rows={3} className="field py-3" dir="auto" />
      </div>
      <fieldset>
        <legend className="label">{t.loc.title}</legend>
        <LocationPicker t={t} value={pos} onChange={setPos} />
      </fieldset>
      {state?.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
      <button type="submit" disabled={pending || !pos} className="btn-primary w-full">{t.app.save}</button>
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

export function ChangeLocationForm({ t, placeId, current }: { t: Messages; placeId: number; current: LatLng }) {
  const [state, action, pending] = useActionState(updatePlaceLocation, undefined);
  const [pos, setPos] = useState<LatLng>(current);
  return (
    <details className="mt-3">
      <summary className="btn-quiet w-full cursor-pointer list-none"><Icon name="pin" size={18} /> {t.loc.change}</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="placeId" value={placeId} />
        <LocationPicker t={t} value={pos} onChange={setPos} />
        {state?.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
        {state?.fields?.saved && <p role="status" className="text-sm font-semibold text-palm">{t.loc.saved}</p>}
        <button type="submit" disabled={pending} className="btn-primary w-full">{t.app.save}</button>
      </form>
    </details>
  );
}
