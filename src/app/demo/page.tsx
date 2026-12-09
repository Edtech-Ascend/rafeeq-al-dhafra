import Link from "next/link";
import { demoSignIn } from "@/app/actions";
import { Icon, type IconName } from "@/components/Icon";
import { locale } from "@/lib/server/locale";
import { fillMissing } from "@/lib/server/translate";
import { en } from "@/lib/i18n/en";

// Bump when the feature screenshots are re-made, so browsers fetch the new ones.
const SHOTS_V = 1;
// Bump when the intro videos in public/demo/media change, so browsers fetch the new ones.
const MEDIA_V = 3;
// Bump when the story videos (public/demo/media/<lang>/story.mp4) change.
const STORY_V = 1;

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

  // Feature screenshots live in public/demo/features/<lang>/ (made by scripts/feature-shots).
  const groups: [string, IconName, string[]][] = [
    [d.forVisitor, "user", ["talk", "chat", "help", "ticket", "map", "sos", "reviews", "directions", "languages"]],
    [d.forLocal, "shop", ["orders", "checkin", "roles", "qr", "profile", "shop", "verify"]],
    [d.forTeam, "award", ["admin", "reports", "ratings"]],
  ];
  const feat = (k: string) => [d[`f_${k}T` as keyof typeof d], d[`f_${k}` as keyof typeof d]] as const;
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
        {/* Intro video in the visitor's own language (owner's rule: everything on the page in one language). */}
        <video key={lang} src={`/demo/media/${lang}/video.mp4?v=${MEDIA_V}`} poster={`/demo/media/${lang}/poster.jpg?v=${MEDIA_V}`} controls playsInline preload="metadata"
          className="block aspect-video w-full rounded-[20px] border border-line bg-surface-2" data-testid="demo-video" />
      </div>

      <div>
        <h2 className="mb-1 text-xl font-bold">{d.storyTitle}</h2>
        <p className="mb-3 text-sm text-ink-2">{d.storyHint}</p>
        {/* Story video (text and music, no voice), also one per language. */}
        <video key={`story-${lang}`} src={`/demo/media/${lang}/story.mp4?v=${STORY_V}`} poster={`/demo/media/${lang}/story.jpg?v=${STORY_V}`} controls playsInline preload="none"
          className="block aspect-video w-full rounded-[20px] border border-line bg-surface-2" data-testid="demo-story" />
      </div>

      <section data-testid="features" className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">{d.featTitle}</h2>
          <p className="mt-1 text-sm text-ink-2">{d.featHint}</p>
        </div>
        {groups.map(([label, icon, keys]) => (
          <div key={label}>
            <h3 className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-lg font-bold text-palm">
              <Icon name={icon} size={20} /> {label}
            </h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3">
              {keys.map((k) => {
                const [title, text] = feat(k);
                const src = `/demo/features/${lang}/${k}.jpg?v=${SHOTS_V}`;
                return (
                  <li key={k} data-testid="feature">
                    <a href={src} target="_blank" rel="noopener" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshots */}
                      <img src={src} alt={title} loading="lazy" width={585} height={1266}
                        className="aspect-[390/600] w-full rounded-2xl border border-line bg-surface-2 object-cover object-top" />
                    </a>
                    <p className="mt-2 font-bold leading-snug">{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-2">{text}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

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
