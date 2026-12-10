"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type FormState } from "@/app/actions";
import { CountrySelect } from "./CountrySelect";
import type { Messages } from "@/lib/i18n";

const ROLE_ICONS: Record<string, string> = {
  visitor: "🧭", family: "🌴", guide: "🗺️", photographer: "📷", storyteller: "📖",
  delivery: "🛵", host: "🐪", kitchen: "🍲", craft: "🧶", rental: "⛺",
};

function ErrorNote({ state }: { state: FormState }) {
  if (!state?.error) return null;
  return (
    <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
      {state.error}
    </p>
  );
}

function PhonePin({ t, phone }: { t: Messages; phone?: string }) {
  return (
    <>
      <div>
        <label htmlFor="phone" className="label">{t.auth.phone}</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required dir="ltr"
          defaultValue={phone} placeholder={t.auth.phoneHint} className="field text-start" />
      </div>
      <div>
        <label htmlFor="pin" className="label">{t.auth.pin}</label>
        <input id="pin" name="pin" type="password" inputMode="numeric" pattern="\d{4,6}" minLength={4} maxLength={6}
          required autoComplete="current-password" dir="ltr" className="field text-start tracking-[0.4em]" />
        <p className="mt-1 text-xs text-ink-2">{t.auth.pinHint}</p>
      </div>
    </>
  );
}

export function SignUpForm({ t, next, kind }: { t: Messages; next: string; kind: "visitor" | "local" }) {
  const [state, action, pending] = useActionState(signUp, undefined);
  const roles = (Object.keys(ROLE_ICONS) as (keyof Messages["roles"])[]).filter((r) => r !== "visitor");
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <p className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold">{kind === "local" ? t.auth.local : t.auth.visitor}</span>
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-palm underline">{t.auth.change}</Link>
      </p>
      <div>
        <label htmlFor="name" className="label">{t.auth.name}</label>
        <input id="name" name="name" required maxLength={40} autoComplete="given-name" defaultValue={state?.fields?.name} className="field" />
      </div>
      <CountrySelect t={t} value={state?.fields?.country} />
      <PhonePin t={t} phone={state?.fields?.phone} />
      {kind === "visitor" ? (
        <input type="hidden" name="roles" value="visitor" />
      ) : (
      <fieldset>
        <legend className="text-lg font-bold">{t.roles.title}</legend>
        <p className="mb-3 text-sm text-ink-2">{t.roles.hint}</p>
        <div className="grid grid-cols-2 gap-3">
          {roles.map((r) => (
            <label key={r} className="card flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 p-3 text-center has-[:checked]:border-palm has-[:checked]:bg-palm/10 has-[:checked]:ring-2 has-[:checked]:ring-palm/40">
              <input type="checkbox" name="roles" value={r} defaultChecked={r === "family"} className="sr-only" />
              <span aria-hidden="true" className="text-3xl">{ROLE_ICONS[r]}</span>
              <span className="text-sm font-semibold">{t.roles[r as keyof Messages["roles"]]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      )}
      <ErrorNote state={state} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{t.auth.signUp}</button>
      <p className="text-center text-sm text-ink-2">
        {t.auth.haveAccount}{" "}
        <Link href={`/signin?next=${encodeURIComponent(next)}`} className="font-semibold text-palm underline">{t.auth.signIn}</Link>
      </p>
    </form>
  );
}

export function AccountTypeChoice({ t, next }: { t: Messages; next: string }) {
  const q = `&next=${encodeURIComponent(next)}`;
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold">{t.auth.accountType}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link href={`/signup?as=visitor${q}`} className="card block p-4 hover:border-palm">
          <span className="block text-lg font-bold">{t.auth.visitor}</span>
          <span className="block text-sm text-ink-2">{t.auth.visitorHint}</span>
        </Link>
        <Link href={`/signup?as=local${q}`} className="card block p-4 hover:border-palm">
          <span className="block text-lg font-bold">{t.auth.local}</span>
          <span className="block text-sm text-ink-2">{t.auth.localHint}</span>
        </Link>
      </div>
      <p className="text-center text-sm text-ink-2">
        {t.auth.haveAccount}{" "}
        <Link href={`/signin?next=${encodeURIComponent(next)}`} className="font-semibold text-palm underline">{t.auth.signIn}</Link>
      </p>
    </div>
  );
}

export function SignInForm({ t, next }: { t: Messages; next: string }) {
  const [state, action, pending] = useActionState(signIn, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <PhonePin t={t} phone={state?.fields?.phone} />
      <ErrorNote state={state} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{t.auth.signIn}</button>
      <p className="text-center text-sm text-ink-2">
        {t.auth.noAccount}{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-palm underline">{t.auth.signUp}</Link>
      </p>
    </form>
  );
}
