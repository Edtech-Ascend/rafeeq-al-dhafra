import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon, type IconName } from "@/components/Icon";
import { chosenLang, locale } from "@/lib/server/locale";

function Tile({ href, icon, title, hint, tone = "surface", soon }: { href?: string; icon: IconName; title: string; hint: string; tone?: "palm" | "surface"; soon?: string }) {
  const body = (
    <>
      <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${tone === "palm" ? "bg-on-palm/15" : "bg-surface-2 text-palm"}`}>
        <Icon name={icon} size={26} />
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-bold">{title}</span>
        <span className={`block text-sm ${tone === "palm" ? "opacity-90" : "text-ink-2"}`}>{soon ?? hint}</span>
      </span>
    </>
  );
  const cls = `flex min-h-20 items-center gap-4 rounded-2xl p-4 ${
    tone === "palm" ? "bg-palm text-on-palm" : "border border-line bg-surface text-ink"
  }`;
  if (!href) return <div className={`${cls} opacity-60`} aria-disabled="true">{body}</div>;
  return <Link href={href} className={cls}>{body}</Link>;
}

export default async function Home() {
  if (!(await chosenLang())) redirect("/language");
  const { t } = await locale();
  return (
    <section className="space-y-3">
      <div className="pb-2">
        <h1 className="text-2xl font-bold">{t.home.hello}</h1>
        <p className="text-ink-2">{t.app.tagline}</p>
      </div>
      <Tile href="/map" icon="map" title={t.home.findOnMap} hint={t.home.findOnMapHint} tone="palm" />
      <Tile href="/map?kind=shop" icon="shop" title={t.home.familyShops} hint={t.home.familyShopsHint} />
      <Tile href="/chat" icon="chat" title={t.home.talk} hint={t.home.talkHint} />
      <Tile icon="guide" title={t.home.requestGuide} hint={t.home.requestGuideHint} soon={t.home.comingSoon} />
      <Link href="/sos" className="flex min-h-14 items-center gap-3 rounded-2xl border border-danger/40 px-4 font-semibold text-danger">
        <Icon name="sos" />
        {t.home.sos}
      </Link>
      <div className="card mt-4 p-4">
        <p className="text-ink">{t.home.becomeProvider}</p>
        <Link href="/signup?as=local" className="btn-accent mt-3 w-full">
          {t.home.becomeProviderCta}
        </Link>
      </div>
    </section>
  );
}
