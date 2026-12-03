import Link from "next/link";
import { PlacesMap } from "@/components/PlacesMap";
import { MAP_CENTER } from "@/lib/config";
import type { Messages } from "@/lib/i18n";
import { SELLING_KINDS } from "@/lib/places";
import { listPlaces } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Map" };

export default async function MapPage({ searchParams }: PageProps<"/map">) {
  const { lang, t } = await locale();
  const onlyShops = (await searchParams).kind === "shop";
  const all = listPlaces();
  const places = onlyShops ? all.filter((p) => (SELLING_KINDS as readonly string[]).includes(p.kind)) : all;
  const kindLabel = (k: string) => t.kinds[k as keyof Messages["kinds"]] ?? k;
  const pins = places.map((p) => ({ id: p.id, name: p.name, icon: p.icon, lat: p.lat, lng: p.lng, kindLabel: kindLabel(p.kind) }));

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{onlyShops ? t.home.familyShops : t.map.title}</h1>
        <div className="flex gap-2 text-sm" role="group">
          <Link href="/map" aria-pressed={!onlyShops} className={`chip min-h-9 px-3 ${!onlyShops ? "bg-palm! text-on-palm!" : ""}`}>{t.map.title}</Link>
          <Link href="/map?kind=shop" aria-pressed={onlyShops} className={`chip min-h-9 px-3 ${onlyShops ? "bg-palm! text-on-palm!" : ""}`}>{t.home.familyShops}</Link>
        </div>
      </div>
      {places.length === 0 ? (
        <p className="card p-6 text-center text-ink-2">{t.map.empty}</p>
      ) : (
        <>
          <PlacesMap places={pins} center={MAP_CENTER} lang={lang} labels={{ ...t.map, poi: t.poi }} />
          <h2 className="mt-5 mb-2 text-lg font-bold">{t.map.list}</h2>
          <ul className="space-y-2">
            {places.map((p) => (
              <li key={p.id}>
                <Link href={`/places/${p.id}`} className="card flex min-h-16 items-center gap-3 p-3">
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-2xl">{p.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold" dir="auto">{p.name}</span>
                    <span className="block text-sm text-ink-2">{kindLabel(p.kind)} · <span dir="auto">{p.hours}</span></span>
                  </span>
                  {p.is_sample === 1 && <span className="chip">{t.app.sample}</span>}
                </Link>
              </li>
            ))}
          </ul>
          {places.some((p) => p.is_sample === 1) && <p className="mt-3 text-xs text-ink-2">{t.app.sampleNote}</p>}
        </>
      )}
    </section>
  );
}
