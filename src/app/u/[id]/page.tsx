import Link from "next/link";
import { notFound } from "next/navigation";
import { startChat } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { RatingBadge, StarsLine } from "@/components/Stars";
import { fmt } from "@/lib/i18n";
import { isLang } from "@/lib/i18n/languages";
import { currentUser } from "@/lib/server/auth";
import { placesOwnedBy, publicUser } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { reviewsOfUser, userStats } from "@/lib/server/reviews";
import { reviewSummary } from "@/lib/server/summary";
import { translate } from "@/lib/server/translate";

export default async function Profile({ params }: PageProps<"/u/[id]">) {
  const id = Number((await params).id);
  const person = Number.isInteger(id) ? publicUser(id) : null;
  if (!person) notFound();
  const [{ lang, t }, me] = await Promise.all([locale(), currentUser()]);
  const stats = userStats(person.id);
  const reviews = reviewsOfUser(person.id);
  const places = placesOwnedBy(person.id);
  const [bio, summary, shown] = await Promise.all([
    person.bio && isLang(person.lang) ? translate(person.bio, person.lang, lang, "", { quick: true }) : null,
    reviewSummary(reviews, lang),
    Promise.all(reviews.slice(0, 10).map(async (r) => ({ ...r, view: r.text && isLang(r.lang) ? await translate(r.text, r.lang, lang, "", { quick: true }) : null }))),
  ]);
  const roles = person.roles.filter((r) => r !== "visitor") as (keyof typeof t.roles)[];

  return (
    <article className="space-y-5" data-testid="profile">
      <header className="card flex flex-col items-center gap-2 p-5 text-center">
        <Avatar name={person.name} photo={person.photo} id={person.id} size={96} />
        <h1 className="text-2xl font-bold" dir="auto">{person.name}</h1>
        <RatingBadge stats={stats} newLabel={t.rating.new} topLabel={t.rating.top} size="lg" />
        {stats.jobs > 0 && <p className="text-sm text-ink-2">{fmt(t.rating.jobs, { n: stats.jobs })}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          {person.id_verified && <span className="chip bg-palm/15! text-palm!">✓ {t.rating.verifiedId}</span>}
          {person.phone_verified && <span className="chip bg-palm/15! text-palm!">✓ {t.rating.verifiedPhone}</span>}
        </div>
        {roles.length > 0 && <ul className="flex flex-wrap justify-center gap-2">{roles.map((r) => <li key={r} className="chip text-sm">{t.roles[r]}</li>)}</ul>}
        {bio && <p className="mt-1" dir="auto">{bio.text}</p>}
        {me && me.id !== person.id && (
          <form action={startChat} className="mt-2 w-full">
            <input type="hidden" name="otherId" value={person.id} />
            <button type="submit" className="btn-primary w-full"><Icon name="chat" size={18} /> {t.profile.message}</button>
          </form>
        )}
      </header>

      {places.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-bold">{t.profile.places}</h2>
          <ul className="space-y-2">
            {places.map((p) => (
              <li key={p.id}><Link href={`/places/${p.id}`} className="card flex min-h-14 items-center gap-3 p-3"><span className="text-2xl" aria-hidden="true">{p.icon}</span><span className="font-semibold" dir="auto">{p.name}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-lg font-bold">{t.rating.reviews}</h2>
        {summary && <div className="card mb-2 p-4"><p className="text-sm font-semibold text-ink-2">✨ {t.rating.summary}</p><p dir="auto">{summary}</p></div>}
        {shown.length === 0 ? <p className="card p-4 text-ink-2">{t.rating.noReviews}</p> : (
          <ul className="space-y-2">
            {shown.map((r) => (
              <li key={r.id} className="card p-3">
                <p className="flex items-center gap-2 text-sm"><Avatar name={r.author_name} photo={r.author_photo} id={r.author_id} size={28} /><span className="font-semibold">{r.author_name}</span> <StarsLine stars={r.stars} /></p>
                {r.view && <p className="mt-1" dir="auto">{r.view.text}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      {person.is_sample && <p className="text-center text-xs text-ink-2">ⓘ {t.app.sampleNote}</p>}
    </article>
  );
}
