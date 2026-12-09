import Link from "next/link";
import { PlacesMap } from "@/components/PlacesMap";
import { MAP_CENTER } from "@/lib/config";
import type { Messages } from "@/lib/i18n";
import { SELLING_KINDS } from "@/lib/places";
import { isOpenNow, listPlaces } from "@/lib/server/data";
import { listPois } from "@/lib/server/pois";
import { inAlDhafra, POI_ICON, poiName } from "@/lib/pois";
import { parseQuery, textMatches } from "@/lib/search";
import { translate } from "@/lib/server/translate";
import { SearchResults, type Result } from "@/components/SearchResults";
import { locale } from "@/lib/server/locale";
import { placeStatsAll } from "@/lib/server/reviews";
import { rankScore } from "@/lib/ratings";
import { RatingBadge } from "@/components/Stars";

export const metadata = { title: "Map" };

export default async function MapPage({ searchParams }: PageProps<"/map">) {
  const { lang, t } = await locale();
  const sp = await searchParams;
  const onlyShops = sp.kind === "shop";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const all = listPlaces().filter((p) => inAlDhafra(p.lat, p.lng)); // Al Dhafra only
  const stats = placeStatsAll();
  const score = (id: number) => rankScore(stats.get(id) ?? { avg: 0, count: 0, jobs: 0 });
  // Best-rated local people first, then landmarks and towns.
  const places = (onlyShops ? all.filter((p) => (SELLING_KINDS as readonly string[]).includes(p.kind)) : all)
    .slice()
    .sort((a, b) => Number(!!b.owner_id) - Number(!!a.owner_id) || score(b.id) - score(a.id));
  const kindLabel = (k: string) => t.kinds[k as keyof Messages["kinds"]] ?? k;
  // Search: understand the words, then pick our places and everyday services that fit.
  let results: Result[] | null = null;
  let query = parseQuery("");
  if (q) {
    const en = lang === "en" || lang === "ar" ? "" : (await translate(q, lang, "en", "", { quick: true })).text;
    query = parseQuery(q, en);
    const { cats, kinds, words, open } = query;
    const anyTopic = cats.length + kinds.length > 0;
    const fits = (topic: boolean, text: string) => (anyTopic ? topic : true) && (words.length === 0 || textMatches(text, words)) && (anyTopic || words.length > 0);
    const ours: Result[] = places
      .filter((p) => fits(kinds.includes(p.kind), `${p.name} ${p.story}`) && (!open || !p.owner_id || isOpenNow(p)))
      .map((p) => ({ key: `p${p.id}`, name: p.name, sub: kindLabel(p.kind), icon: p.icon, lat: p.lat, lng: p.lng, href: `/places/${p.id}`, open: isOpenNow(p) }));
    const services: Result[] = listPois()
      .filter((s) => fits(cats.includes(s.cat), `${s.name} ${s.nameAr} ${s.nameEn}`))
      .map((s) => ({ key: s.id, name: poiName(s, lang) || t.poi[s.cat], sub: t.poi[s.cat], icon: POI_ICON[s.cat], lat: s.lat, lng: s.lng }));
    results = [...ours, ...services];
  }
  const pins = places.map((p) => ({ id: p.id, name: p.name, icon: p.icon, lat: p.lat, lng: p.lng, kindLabel: kindLabel(p.kind), kind: p.kind }));

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold sm:text-2xl">{onlyShops ? t.home.familyShops : t.map.title}</h1>
        <div className="flex gap-2 text-sm" role="group" data-guide="map-chips">
          <Link href="/map" aria-pressed={!onlyShops} className={`chip min-h-9 px-3 ${!onlyShops ? "bg-palm! text-on-palm!" : ""}`}>{t.map.title}</Link>
          <Link href="/map?kind=shop" aria-pressed={onlyShops} className={`chip min-h-9 px-3 ${onlyShops ? "bg-palm! text-on-palm!" : ""}`}>{t.home.familyShops}</Link>
        </div>
      </div>
      {places.length === 0 ? (
        <p className="card p-6 text-center text-ink-2">{t.map.empty}</p>
      ) : (
        <>
          {results && (
            <section className="mb-4" aria-live="polite">
              <h2 className="mb-2 text-lg font-bold" dir="auto">{t.map.results.replace("{q}", q)}</h2>
              {results.length === 0 ? (
                <p className="card p-4 text-ink-2">{t.map.noResults}</p>
              ) : (
                <SearchResults items={results} near={query.near} labels={{ kmAway: t.map.kmAway, directions: t.map.directions, openNow: t.map.openNow }} />
              )}
            </section>
          )}
          <div data-guide="map"><PlacesMap places={pins} center={MAP_CENTER} lang={lang} labels={{ ...t.map, poi: t.poi }} initialCats={query.cats} autoNear={query.near} satellite={satelliteSource()} key={q} /></div>
          <h2 className="mt-5 mb-2 text-lg font-bold" data-guide="map-list">{t.map.list}</h2>
          <ul className="space-y-2">
            {places.map((p) => (
              <li key={p.id}>
                <Link href={`/places/${p.id}`} className="card flex min-h-16 items-center gap-3 p-3">
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-2xl">{p.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold" dir="auto">{p.name}</span>
                    <span className="block text-sm text-ink-2">{kindLabel(p.kind)} · <span dir="auto">{p.hours}</span></span>
                    {p.owner_id && <RatingBadge stats={stats.get(p.id) ?? { avg: 0, count: 0, jobs: 0 }} newLabel={t.rating.new} topLabel={t.rating.top} />}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Satellite photos: Mapbox or Esri, whichever key is set in the hosting panel (both have free tiers that allow commercial apps). */
function satelliteSource() {
  if (process.env.MAPBOX_TOKEN)
    return {
      // Static Tiles API (the older v4 raster address answers 429 for new accounts).
      url: `https://api.mapbox.com/styles/v1/mapbox/satellite-v9/tiles/512/{z}/{x}/{y}?access_token=${encodeURIComponent(process.env.MAPBOX_TOKEN)}`,
      attribution: '© <a href="https://www.mapbox.com/about/maps/">Mapbox</a> © <a href="https://www.maxar.com/">Maxar</a>',
      big: true, // 512-pixel tiles
    };
  if (process.env.ESRI_API_KEY)
    return {
      url: `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(process.env.ESRI_API_KEY)}`,
      attribution: "Powered by Esri | Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    };
  return null;
}
