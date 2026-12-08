import Link from "next/link";
import { demoSignIn, setLanguage } from "@/app/actions";
import { Icon, type IconName } from "@/components/Icon";
import { locale } from "@/lib/server/locale";

export const metadata = {
  title: "Rafeeq Al Dhafra · Demo",
  description: "A companion app for visitors to Al Dhafra: local families, real experiences, talk in any language.",
};

// The page judges open first: what Rafeeq is, one-tap demo accounts, and a short guided tour.
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { t, lang } = await locale();
  const off = (await searchParams).off === "1";
  const d = t.demo;
  const steps: [IconName, string, string, string][] = [
    ["map", d.step1, d.step1Hint, "/map"],
    ["qr", d.step2, d.step2Hint, "/places/4#experiences"],
    ["talk", d.step3, d.step3Hint, "/talk"],
    ["sos", d.step4, d.step4Hint, "/sos"],
  ];

  return (
    <section className="mx-auto max-w-3xl space-y-6" data-testid="demo">
      <form action={setLanguage} className="flex justify-end gap-2">
        <input type="hidden" name="next" value="/demo" />
        {(["en", "ar"] as const).map((l) => (
          <button key={l} type="submit" name="lang" value={l} aria-pressed={lang === l}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ${lang === l ? "bg-palm text-on-palm" : "border border-line bg-surface"}`}>
            {l === "en" ? "English" : "العربية"}
          </button>
        ))}
      </form>

      <header className="space-y-3">
        <p className="chip">{d.badge}</p>
        <h1 className="text-3xl font-bold lg:text-4xl">{d.title}</h1>
        <p className="text-lg leading-relaxed text-ink-2">{d.lead}</p>
      </header>

      <div className="card space-y-3 p-5">
        <h2 className="text-xl font-bold">{d.tryTitle}</h2>
        <p className="text-sm text-ink-2">{d.tryHint}</p>
        {off && <p role="alert" className="text-sm text-danger">{d.off}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {([["visitor", "user", d.asVisitor, d.asVisitorHint], ["provider", "shop", d.asProvider, d.asProviderHint]] as const).map(([role, icon, title, hint]) => (
            <form key={role} action={demoSignIn}>
              <input type="hidden" name="role" value={role} />
              <button type="submit" data-testid={`demo-${role}`}
                className={`flex min-h-20 w-full items-center gap-4 rounded-[20px] p-4 text-start ${role === "visitor" ? "bg-palm text-on-palm hover:brightness-110" : "border border-line bg-surface hover:border-palm"}`}>
                <Icon name={icon} size={30} className="shrink-0" />
                <span>
                  <span className="block text-lg font-bold">{title}</span>
                  <span className="block text-sm opacity-85">{hint}</span>
                </span>
              </button>
            </form>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-xl font-bold">{d.tourTitle}</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {steps.map(([icon, title, hint, href], i) => (
            <li key={href}>
              <Link href={href} className="card flex h-full gap-3 p-4 hover:border-palm">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2 font-bold text-palm">{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-bold"><Icon name={icon} size={18} className="text-palm" /> {title}</span>
                  <span className="mt-1 block text-sm text-ink-2">{hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>

      <p className="text-sm text-ink-2">{d.facts}</p>
      <p className="text-xs text-ink-2">{d.sample}</p>
    </section>
  );
}
