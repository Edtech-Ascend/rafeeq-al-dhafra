import Link from "next/link";
import { notFound } from "next/navigation";
import { setOpenNow, startChat, toggleFollow } from "@/app/actions";
import { DirectionsButton } from "@/components/DirectionsSheet";
import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import { RatingBadge, StarsLine } from "@/components/Stars";
import { OrderForm } from "@/components/OrderForm";
import { Experiences } from "@/components/Experiences";
import { ReportForm } from "@/components/ReportForm";
import type { Messages } from "@/lib/i18n";
import { isLang, langInfo } from "@/lib/i18n/languages";
import { currentUser } from "@/lib/server/auth";
import { getPlace, isFollowing, isOpenNow, productsOf } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { translate } from "@/lib/server/translate";
import { placeStats, reviewsOfPlace } from "@/lib/server/reviews";
import { reviewSummary } from "@/lib/server/summary";

export default async function PlacePage({ params, searchParams }: PageProps<"/places/[id]">) {
  const id = Number((await params).id);
  const refused = (await searchParams).exp;
  const place = Number.isInteger(id) ? getPlace(id) : null;
  if (!place) notFound();
  const [{ lang, t }, user] = await Promise.all([locale(), currentUser()]);
  const products = productsOf(place.id);
  const story = place.story ? await translate(place.story, place.story_lang, lang, "", { quick: true }) : null;
  const isOwner = user?.id === place.owner_id;
  const following = user ? isFollowing(user.id, place.id) : false;
  const stats = placeStats(place.id);
  const reviews = reviewsOfPlace(place.id);
  const [summary, shown] = await Promise.all([
    reviewSummary(reviews, lang),
    Promise.all(reviews.slice(0, 10).map(async (r) => ({ ...r, view: r.text && isLang(r.lang) ? await translate(r.text, r.lang, lang, "", { quick: true }) : null }))),
  ]);

  return (
    <article className="space-y-5">
      <Link href="/map" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2 hover:text-palm">
        <Icon name="back" size={18} flip /> {t.app.back}
      </Link>
      <header className="flex items-start gap-4">
        <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-surface-2 text-4xl">{place.icon}</span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold" dir="auto">{place.name}</h1>
          <p className="text-ink-2">
            {t.kinds[place.kind as keyof Messages["kinds"]] ?? place.kind}
            {place.hours && <> · <span dir="auto">{place.hours}</span></>}
          </p>
          {isOpenNow(place) && <p className="text-sm font-semibold text-palm" data-testid="open-now">● {t.map.openNow}</p>}
          {place.owner_id && <div className="mt-1"><RatingBadge stats={stats} newLabel={t.rating.new} topLabel={t.rating.top} size="lg" /></div>}
          {place.owner_name && place.owner_id && (
            <Link href={`/u/${place.owner_id}`} className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-palm underline">
              <Avatar name={place.owner_name} photo={place.owner_photo} id={place.owner_id} size={24} /> {place.owner_name}
              {place.owner_verified && <span title={t.rating.verifiedId}>✓</span>}
            </Link>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <DirectionsButton lat={place.lat} lng={place.lng} name={place.name} label={t.map.directions} className="btn-quiet col-span-2" />
        {place.owner_id && !isOwner && (
          <form action={startChat}>
            <input type="hidden" name="placeId" value={place.id} />
            <input type="hidden" name="otherId" value={place.owner_id} />
            <button type="submit" className="btn-primary w-full"><Icon name="chat" size={18} /> {t.place.message}</button>
          </form>
        )}
        {!isOwner && (
          <form action={toggleFollow}>
            <input type="hidden" name="placeId" value={place.id} />
            <input type="hidden" name="on" value={following ? "0" : "1"} />
            <button type="submit" aria-pressed={following} className={following ? "btn-quiet w-full border-palm text-palm" : "btn-accent w-full"} data-testid="follow">
              {following ? <><Icon name="heart" size={18} fill /> {t.place.following}</> : <><Icon name="heart" size={18} /> {t.place.follow}</>}
            </button>
          </form>
        )}
        {isOwner && (
          <form action={setOpenNow} className="col-span-2">
            <input type="hidden" name="placeId" value={place.id} />
            <input type="hidden" name="open" value={isOpenNow(place) ? "0" : "1"} />
            <button type="submit" aria-pressed={isOpenNow(place)} className={isOpenNow(place) ? "btn-quiet w-full" : "btn-primary w-full"} data-testid="open-toggle">
              {isOpenNow(place) ? t.place.closeNow : t.place.openNowBtn}
            </button>
          </form>
        )}
        {isOwner && (
          <Link href={`/places/${place.id}/qr`} className="btn-accent col-span-2"><Icon name="qr" size={18} /> {t.place.qr}</Link>
        )}
      </div>

      {story && (
        <section className="card p-4">
          <h2 className="mb-2 text-lg font-bold">{t.place.story}</h2>
          <p dir="auto" className="leading-relaxed">{story.text}</p>
          {place.story_lang !== lang && (
            <details className="mt-2 text-sm text-ink-2">
              <summary className="cursor-pointer">{story.ok ? t.chat.original : t.chat.noTranslation}</summary>
              <p dir="auto" lang={place.story_lang} className="mt-1">{place.story}</p>
              <p className="mt-1 text-xs">{langInfo(place.story_lang).name}</p>
            </details>
          )}
          {place.source && (
            <p className="mt-2 text-xs text-ink-2">
              {t.place.source}:{" "}
              <a href={place.source} target="_blank" rel="noopener noreferrer" className="underline" dir="ltr">
                {new URL(place.source).hostname}
              </a>
            </p>
          )}
        </section>
      )}

      {place.owner_id && (
        <Experiences placeId={place.id} t={t} lang={lang} isOwner={isOwner} signedIn={!!user} refused={typeof refused === "string" ? refused : undefined} />
      )}

      <section>
        <h2 className="mb-2 text-lg font-bold">{t.place.products}</h2>
        {products.length === 0 || !place.owner_id ? (
          <p className="card p-4 text-ink-2">{t.place.noProducts}</p>
        ) : isOwner ? (
          <ul className="space-y-2">{products.map((p) => <li key={p.id} className="card p-3" dir="auto">{p.icon} {p.name}</li>)}</ul>
        ) : (
          <OrderForm t={t} placeId={place.id} products={products} signedIn={!!user} />
        )}
      </section>
      {user && !isOwner && (
        <ReportForm t={t} kinds={["not_here", "price", "fake", "other"]} next={`/places/${place.id}`} placeId={place.id} targetId={place.owner_id ?? undefined} />
      )}
      {place.owner_id && (
        <section data-testid="reviews">
          <h2 className="mb-2 text-lg font-bold">{t.rating.reviews}</h2>
          {summary && (
            <div className="card mb-2 border-dune/40 p-4">
              <p className="text-sm font-semibold text-ink-2">{t.rating.summary}</p>
              <p dir="auto">{summary}</p>
            </div>
          )}
          {shown.length === 0 ? (
            <p className="card p-4 text-ink-2">{t.rating.noReviews}</p>
          ) : (
            <ul className="space-y-2">
              {shown.map((r) => (
                <li key={r.id} className="card p-3">
                  <p className="flex items-center gap-2 text-sm">
                    <Avatar name={r.author_name} photo={r.author_photo} id={r.author_id} size={28} />
                    <span className="font-semibold">{r.author_name}</span> <StarsLine stars={r.stars} />
                  </p>
                  {r.view && <p className="mt-1" dir="auto">{r.view.text}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {place.is_sample === 1 && <p className="pt-2 text-center text-xs text-ink-2">ⓘ {t.app.sampleNote}</p>}
    </article>
  );
}
