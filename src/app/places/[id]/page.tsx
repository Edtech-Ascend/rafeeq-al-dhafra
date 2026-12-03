import Link from "next/link";
import { notFound } from "next/navigation";
import { startChat, toggleFollow } from "@/app/actions";
import { Icon } from "@/components/Icon";
import { OrderForm } from "@/components/OrderForm";
import type { Messages } from "@/lib/i18n";
import { langInfo } from "@/lib/i18n/languages";
import { directions } from "@/lib/places";
import { currentUser } from "@/lib/server/auth";
import { getPlace, isFollowing, productsOf } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { translate } from "@/lib/server/translate";

export default async function PlacePage({ params }: PageProps<"/places/[id]">) {
  const id = Number((await params).id);
  const place = Number.isInteger(id) ? getPlace(id) : null;
  if (!place) notFound();
  const [{ lang, t }, user] = await Promise.all([locale(), currentUser()]);
  const products = productsOf(place.id);
  const story = place.story ? await translate(place.story, place.story_lang, lang) : null;
  const dir = directions(place.lat, place.lng);
  const isOwner = user?.id === place.owner_id;
  const following = user ? isFollowing(user.id, place.id) : false;

  return (
    <article className="space-y-5">
      <Link href="/map" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2">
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
          {place.is_sample === 1 && <span className="chip mt-1">{t.app.sampleNote}</span>}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <a href={dir.google} target="_blank" rel="noopener noreferrer" className="btn-quiet"><Icon name="map" size={18} /> {t.map.openGoogle}</a>
        <a href={dir.apple} target="_blank" rel="noopener noreferrer" className="btn-quiet"><Icon name="map" size={18} /> {t.map.openApple}</a>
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
            <button type="submit" aria-pressed={following} className="btn-quiet w-full"><Icon name="heart" size={18} /> {following ? t.place.following : t.place.follow}</button>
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
    </article>
  );
}
