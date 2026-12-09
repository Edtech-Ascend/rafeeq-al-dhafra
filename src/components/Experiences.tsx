import Link from "next/link";
import { addExperience, addExperienceTime, bookExperience } from "@/app/actions";
import { fmt, type Messages } from "@/lib/i18n";
import type { Lang } from "@/lib/i18n/languages";
import { experiencesOf } from "@/lib/server/experiences";
import { translate } from "@/lib/server/translate";

export function whenLabel(ms: number, lang: string) {
  return new Intl.DateTimeFormat(lang, { timeZone: "Asia/Dubai", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(ms);
}

/** Refusal from ?exp=… after a booking or an owner form. */
function refusalText(t: Messages, code: string | undefined) {
  if (!code) return null;
  const own = t.exp[`refuse_${code}` as keyof Messages["exp"]];
  if (own) return own;
  if (code === "frozen") return t.trust.frozen;
  return t.trust[`refuse_${code}` as keyof Messages["trust"]] ?? t.exp.refuse_invalid;
}

export async function Experiences({ placeId, t, lang, isOwner, signedIn, refused }: { placeId: number; t: Messages; lang: Lang; isOwner: boolean; signedIn: boolean; refused?: string }) {
  const list = experiencesOf(placeId);
  if (list.length === 0 && !isOwner) return null;
  const shown = await Promise.all(
    list.map(async (e) => {
      const [title, details] = await Promise.all([
        translate(e.title, e.lang, lang, "", { quick: true }),
        e.details ? translate(e.details, e.lang, lang, "", { quick: true }) : null,
      ]);
      return { ...e, titleView: title.text, detailsView: details?.text ?? "" };
    }),
  );
  const msg = refusalText(t, refused);

  return (
    <section id="experiences" data-testid="experiences" className="scroll-mt-20">
      <h2 className="mb-2 text-lg font-bold">{t.exp.title}</h2>
      {msg && <p role="alert" className="card mb-2 border-danger/40 p-3 text-sm text-danger">{msg}</p>}
      <ul className="space-y-3">
        {shown.map((e) => (
          <li key={e.id} className="card space-y-3 p-4" data-testid="experience">
            <div>
              <p className="font-bold" dir="auto">{e.titleView}</p>
              {e.detailsView && <p className="mt-1 text-sm text-ink-2" dir="auto">{e.detailsView}</p>}
              <p className="mt-1 text-sm font-semibold">
                {fmt(t.exp.perPerson, { amount: e.price_aed })} · {fmt(t.exp.minutes, { n: e.minutes })}
              </p>
            </div>
            {isOwner ? (
              <>
                {e.slots.length === 0 ? (
                  <p className="text-sm text-ink-2">{t.exp.noTimes}</p>
                ) : (
                  <ul className="flex flex-wrap gap-2 text-sm">
                    {e.slots.map((s) => (
                      <li key={s.id} className="rounded-full bg-surface-2 px-3 py-1">{whenLabel(s.starts_at, lang)} · {fmt(t.exp.booked, { n: s.booked })}</li>
                    ))}
                  </ul>
                )}
                <form action={addExperienceTime} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="placeId" value={placeId} />
                  <input type="hidden" name="experienceId" value={e.id} />
                  <label className="grow text-sm">
                    {t.exp.addTime} <span className="text-ink-2">({t.exp.uaeTime})</span>
                    <input type="datetime-local" name="startsAt" required className="field mt-1" />
                  </label>
                  <button type="submit" className="btn-primary min-h-11 px-4 text-sm">{t.place.add}</button>
                </form>
              </>
            ) : e.slots.length === 0 ? (
              <p className="text-sm text-ink-2">{t.exp.noTimes}</p>
            ) : !signedIn ? (
              <Link href={`/signin?next=${encodeURIComponent(`/places/${placeId}#experiences`)}`} className="btn-primary w-full">{t.exp.signInToBook}</Link>
            ) : (
              <form action={bookExperience} className="space-y-3">
                <input type="hidden" name="placeId" value={placeId} />
                <fieldset>
                  <legend className="mb-1 text-sm font-semibold">{t.exp.pickTime}</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {e.slots.map((s, i) => (
                      <label key={s.id} className={`slot-chip ${s.left <= 0 ? "opacity-50" : ""}`}>
                        <input type="radio" name="slotId" value={s.id} required disabled={s.left <= 0} defaultChecked={i === 0 && s.left > 0} className="sr-only" />
                        <span>{whenLabel(s.starts_at, lang)}</span>
                        <span className="text-xs text-ink-2">{s.left > 0 ? fmt(t.exp.seatsLeft, { n: s.left }) : t.exp.full}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="flex items-end gap-2">
                  <label className="text-sm">
                    {t.exp.people}
                    <input type="number" name="people" min={1} max={20} defaultValue={1} required className="field mt-1 !w-24" />
                  </label>
                  <button type="submit" className="btn-primary min-h-11 grow" data-testid="book">{t.exp.book}</button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <details className="card mt-3 p-4" open={list.length === 0}>
          <summary className="cursor-pointer font-semibold">{t.exp.add}</summary>
          <form action={addExperience} className="mt-3 space-y-2">
            <input type="hidden" name="placeId" value={placeId} />
            <label className="block text-sm">{t.exp.fTitle}<input name="title" required minLength={3} maxLength={80} className="field mt-1" dir="auto" /></label>
            <label className="block text-sm">{t.exp.fDetails}<textarea name="details" maxLength={600} rows={3} className="field mt-1" dir="auto" /></label>
            <div className="grid grid-cols-3 items-end gap-2">
              <label className="text-sm">{t.exp.fPrice}<input type="number" name="price" min={0} max={10000} required className="field mt-1" /></label>
              <label className="text-sm">{t.exp.fMinutes}<input type="number" name="minutes" min={10} max={1440} defaultValue={60} required className="field mt-1" /></label>
              <label className="text-sm">{t.exp.fSeats}<input type="number" name="seats" min={1} max={200} defaultValue={8} required className="field mt-1" /></label>
            </div>
            <button type="submit" className="btn-primary w-full">{t.exp.add}</button>
          </form>
        </details>
      )}
    </section>
  );
}
