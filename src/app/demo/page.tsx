import Link from "next/link";
import { demoSignIn } from "@/app/actions";
import { Icon, type IconName } from "@/components/Icon";
import { locale } from "@/lib/server/locale";
import { fillMissing } from "@/lib/server/translate";
import { en } from "@/lib/i18n/en";

// Bump when the files in public/demo/media change, so browsers fetch the new ones.
const MEDIA_V = 3;

export const metadata = {
  title: "Demo for judges",
  description: "A companion app for visitors to Al Dhafra: local families, real experiences, talk in any language.",
};

// The page judges open first: what Rafeeq is, one-tap demo accounts, and a short guided tour.
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { t, lang } = await locale();
  const off = (await searchParams).off === "1";
  const d = await fillMissing(t.demo, en.demo, lang);
  const steps: [IconName, string, string, string][] = [
    ["map", d.step1, d.step1Hint, "/map"],
    ["qr", d.step2, d.step2Hint, "/places/4#experiences"],
    ["talk", d.step3, d.step3Hint, "/talk"],
    ["sos", d.step4, d.step4Hint, "/sos"],
  ];

  // Video and screenshots in the visitor's own language (owner's rule: everything on the page in one language).
  const media = `/demo/media/${lang}`;
  const shots: [string, string][] = [
    ["home", d.capHome], ["book", d.capBook], ["ticket", d.capTicket], ["place", d.capPlace],
    ["help", d.capHelp], ["sos", d.capSos], ["talk", d.capTalk],
  ];
  const doc: [string, string][] = [
    [d.docProblemT, d.docProblem], [d.docSolutionT, d.docSolution], [d.docBuiltT, d.docBuilt], [d.docTechT, d.docTech], [d.docNextT, d.docNext],
  ];

  return (
    <section className="mx-auto max-w-3xl space-y-6" data-testid="demo">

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

      <div>
        <h2 className="mb-1 text-xl font-bold">{d.videoTitle}</h2>
        <p className="mb-3 text-sm text-ink-2">{d.videoHint}</p>
        <video key={lang} src={`${media}/video.mp4?v=${MEDIA_V}`} poster={`${media}/poster.jpg?v=${MEDIA_V}`} controls playsInline preload="metadata"
          className="block aspect-video w-full rounded-[20px] border border-line bg-surface-2" data-testid="demo-video" />
      </div>

      <div>
        <h2 className="mb-1 text-xl font-bold">{d.designTitle}</h2>
        <p className="mb-3 text-sm text-ink-2">{d.designHint}</p>
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
          {shots.map(([file, cap]) => (
            <li key={file} className="w-44 shrink-0 snap-start">
              <a href={`${media}/${file}.jpg?v=${MEDIA_V}`} target="_blank" rel="noopener">
                {/* eslint-disable-next-line @next/next/no-img-element -- small static screenshots */}
                <img src={`${media}/${file}.jpg?v=${MEDIA_V}`} alt={cap} loading="lazy" className="aspect-[360/780] w-full rounded-xl border border-line object-cover object-top" />
              </a>
              <p className="mt-1 text-center text-xs font-semibold">{cap}</p>
            </li>
          ))}
        </ul>
        <a href={`${media}/desktop.jpg?v=${MEDIA_V}`} target="_blank" rel="noopener" className="mt-3 block">
          {/* eslint-disable-next-line @next/next/no-img-element -- static screenshot */}
          <img src={`${media}/desktop.jpg?v=${MEDIA_V}`} alt={d.capDesktop} loading="lazy" className="w-full rounded-xl border border-line" />
        </a>
      </div>

      <article className="card space-y-4 p-5" data-testid="demo-doc">
        <h2 className="text-xl font-bold">{d.docTitle}</h2>
        {doc.map(([h, body]) => (
          <section key={h}>
            <h3 className="font-bold">{h}</h3>
            <p className="mt-1 leading-relaxed text-ink-2">{body}</p>
          </section>
        ))}
      </article>

      <p className="text-sm text-ink-2">{d.facts}</p>
      <p className="text-xs text-ink-2">{d.sample}</p>
    </section>
  );
}
