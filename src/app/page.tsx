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
  const cls = `transition flex min-h-20 items-center gap-4 rounded-[20px] p-4 ${
    tone === "palm" ? "bg-palm text-on-palm hover:brightness-110" : "border border-line bg-surface text-ink hover:border-palm hover:bg-surface-2"
  }`;
  if (!href) return <div className={`${cls} opacity-60`} aria-disabled="true">{body}</div>;
  return <Link href={href} className={cls}>{body}</Link>;
}

/** Noon-style round shortcut: icon in a soft tile, short label under it. */
function Circle({ href, icon, emoji, label }: { href: string; icon?: IconName; emoji?: string; label: string }) {
  return (
    <Link href={href} className="group flex flex-col items-center gap-1.5 text-center">
      <span className="grid size-16 place-items-center rounded-[20px] bg-surface-2 text-palm transition group-hover:bg-palm group-hover:text-on-palm" aria-hidden="true">
        {icon ? <Icon name={icon} size={28} /> : <span className="text-2xl">{emoji}</span>}
      </span>
      <span className="text-xs font-semibold leading-tight text-ink">{label}</span>
    </Link>
  );
}

export default async function Home() {
  if (!(await chosenLang())) redirect("/language");
  const { t } = await locale();
  return (
    <section className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
      <div className="pb-2 lg:col-span-2">
        <h1 className="text-2xl font-bold">{t.home.hello}</h1>
        <p className="text-ink-2">{t.app.tagline}</p>
      </div>
      <div className="grid grid-cols-4 gap-2 lg:col-span-2 lg:max-w-xl">
        <Circle href="/talk" emoji="🗣️" label={t.voice.open} />
        <Circle href="/map?kind=shop" icon="shop" label={t.home.familyShops} />
        <Circle href="/chat" icon="chat" label={t.home.talk} />
        <Circle href="/bookings" icon="bag" label={t.tabs.bookings} />
      </div>
      <Tile href="/map" icon="map" title={t.home.explore} hint={t.home.exploreHint} tone="palm" />
      <Tile href="/help" icon="guide" title={t.home.help} hint={t.home.helpHint} />
      <Link href="/sos" className="flex min-h-16 items-center gap-3 rounded-full bg-danger transition hover:brightness-110 lg:col-span-2 px-4 text-lg font-bold text-white">
        <Icon name="sos" />
        {t.home.sos}
      </Link>
      <div className="card mt-4 p-4 lg:col-span-2 lg:mt-0">
        <p className="text-ink">{t.home.becomeProvider}</p>
        <Link href="/signup?as=local" className="btn-accent mt-3 w-full">
          {t.home.becomeProviderCta}
        </Link>
      </div>
    </section>
  );
}
