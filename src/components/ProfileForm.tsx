"use client";

import { useActionState, useState } from "react";
import { saveProfile } from "@/app/actions";
import { CountrySelect } from "./CountrySelect";
import type { Messages } from "@/lib/i18n";

export function ProfileForm({ t, bio, photo, name, id, country }: { t: Messages; bio: string; photo: string; name: string; id: number; country: string }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const src = preview ?? (photo ? `/api/photo/${photo}` : null);
  return (
    <form action={action} className="card space-y-3 p-4" data-testid="profile-form">
      <h2 className="text-lg font-bold">{t.profile.edit}</h2>
      <label className="flex cursor-pointer items-center gap-3">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="size-20 rounded-full object-cover" />
        ) : (
          <span aria-hidden="true" className="grid size-20 place-items-center rounded-full text-3xl font-bold text-white" style={{ background: `hsl(${(id * 47) % 360} 45% 42%)` }}>{name.charAt(0).toUpperCase()}</span>
        )}
        <span className="btn-quiet px-4">{t.profile.changePhoto}</span>
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
      </label>
      <div>
        <label htmlFor="bio" className="label">{t.profile.bio}</label>
        <textarea id="bio" name="bio" defaultValue={bio} maxLength={400} rows={3} className="field py-3" dir="auto" />
      </div>
      <CountrySelect key={country} t={t} value={country} />
      {state?.error && <p role="alert" className="text-sm font-semibold text-danger">{state.error}</p>}
      {state?.fields?.saved && <p role="status" className="text-sm font-semibold text-palm">✓ {t.profile.saved}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? t.app.loading : t.app.save}</button>
    </form>
  );
}
