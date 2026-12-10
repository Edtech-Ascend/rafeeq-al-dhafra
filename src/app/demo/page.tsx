import Link from "next/link";
import { demoSignIn } from "@/app/actions";
import { Icon, type IconName } from "@/components/Icon";
import { db } from "@/lib/server/db";
import { locale } from "@/lib/server/locale";
import { fillMissing, translate } from "@/lib/server/translate";
import { shownFeedback, FEEDBACK_LINKS, FEEDBACK_TRIED, FEEDBACK_WHO } from "@/lib/server/feedback";
import { FeedbackForm } from "@/components/FeedbackForm";
import { StarsLine } from "@/components/Stars";
import { isLang } from "@/lib/i18n/languages";
import { en } from "@/lib/i18n/en";
import QRCode from "qrcode";
import { InstallButton } from "@/components/InstallButton";
import { publicOrigin } from "@/lib/server/origin";

// Bump when the feature screenshots are re-made, so browsers fetch the new ones.
const SHOTS_V = 2;
// Bump when the story videos (public/demo/media/<lang>/story.mp4) change.
const STORY_V = 2;
const REPO = "https://github.com/Edtech-Ascend/rafeeq-al-dhafra";
// Spelling as on the hackathon dashboard; Arabic on Arabic pages.
const TEAM = { en: ["Mohamed Hassan Abdelgadir", "Hossam Ibrahim Saber Aly"], ar: ["محمد حسن عبدالقادر", "حسام إبراهيم صابر علي"] };

export const metadata = {
  title: "Demo for judges",
  description: "A companion app for visitors to Al Dhafra: local families, real experiences, talk in any language.",
};

// The page judges open first: what Rafeeq is, one-tap demo accounts, and a short guided tour.
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { t, lang } = await locale();
  const sp = await searchParams;
  const off = sp.off === "1";
  const fb = typeof sp.fb === "string" ? sp.fb : "";
  const [d, s] = await Promise.all([fillMissing(t.demo, en.demo, lang), fillMissing(t.show, en.show, lang)]);
  const origin = await publicOrigin();
  const qr = await QRCode.toString(`${origin}/`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a2118", light: "#ffffff" } });
  // The live site has no sample data (owner, 10 Dec 2026): the one-tap demo accounts and the sample palm-farm step
  // show only where SEED=demo loaded them (tests and screenshots).
  const samples = !!db().prepare("SELECT 1 FROM users WHERE is_sample = 1 LIMIT 1").get();
  const steps: [IconName, string, string, string][] = [
    ["map", d.step1, d.step1Hint, "/map"],
    ...(samples ? [["qr", d.step2, d.step2Hint, "/places/4#experiences"] as [IconName, string, string, string]] : []),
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
  // Real testers only, shown after the team approves them on /admin. Their words are translated into the reader's language.
  const feedback = await Promise.all(shownFeedback().map(async (f) => ({
    ...f, shown: isLang(f.lang) && f.lang !== lang ? (await translate(f.text, f.lang, lang, "", { quick: true })).text : f.text,
  })));
  const team = lang === "ar" ? TEAM.ar : TEAM.en;
  const fbNote = { sent: d.fbSent, error: d.fbError, busy: d.fbBusy, file: d.fbFile }[fb];
  const doc: [string, string][] = [
    [d.docProblemT, d.docProblem], [d.docSolutionT, d.docSolution], [d.docBuiltT, d.docBuilt], [d.docTechT, d.docTech], [d.docNextT, d.docNext],
  ];

  return (
    <section className="mx-auto max-w-3xl space-y-6" data-testid="demo">

      <header className="space-y-3">
        <p className="chip">{d.badge}</p>
        <h1 className="text-3xl font-bold lg:text-4xl">{d.title}</h1>
        <p className="text-lg leading-relaxed text-ink-2">{d.lead}</p>
        <nav className="flex flex-wrap gap-2 pt-1" data-testid="demo-links">
          <Link href="/" className="btn-primary">{d.openApp}</Link>
          <a href={REPO} target="_blank" rel="noopener" className="btn-quiet">{d.code}</a>
          <a href="#feedback" className="btn-quiet">{d.feedback}</a>
        </nav>
        <p className="flex items-center gap-3">
          <span className="block size-24 shrink-0 overflow-hidden rounded-xl border border-line bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} />
          <span className="text-sm text-ink-2">{s.scanHint}<span className="mt-1 block font-semibold text-ink" dir="ltr">{origin.replace(/^https?:\/\//, "")}</span></span>
        </p>
      </header>

      <div className="card space-y-2 p-5">
        <h2 className="text-xl font-bold">{d.howTitle}</h2>
        <p className="leading-relaxed text-ink-2">{d.howText}</p>
      </div>

      <section id="install" className="scroll-mt-20 space-y-3" data-testid="install">
        <div>
          <h2 className="text-xl font-bold">{s.installTitle}</h2>
          <p className="mt-1 text-sm text-ink-2">{s.installHint}</p>
        </div>
        <InstallButton t={t.install} />
        <ul className="grid gap-3 sm:grid-cols-3">
          {([[s.android, s.androidSteps], [s.iphone, s.iphoneSteps], [s.desktop, s.desktopSteps]] as const).map(([h, body]) => (
            <li key={h} className="card p-4">
              <h3 className="font-bold">{h}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-2">{s.storeNote}</p>
      </section>

      {samples && <div className="card space-y-3 p-5">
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
      </div>}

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
        <h2 className="mb-1 text-xl font-bold">{d.storyTitle}</h2>
        <p className="mb-3 text-sm text-ink-2">{d.storyHint}</p>
        {/* Story video (text and music, no voice), also one per language. Only the small poster loads; the ~9 MB video starts on tap. */}
        <video key={`story-${lang}`} src={`/demo/media/${lang}/story.mp4?v=${STORY_V}`} poster={`/demo/media/${lang}/story.webp?v=${STORY_V}`} controls playsInline preload="none"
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
                const full = `/demo/features/${lang}/${k}.jpg?v=${SHOTS_V}`;
                return (
                  <li key={k} data-testid="feature">
                    <a href={full} target="_blank" rel="noopener" className="block">
                      {/* Small WebP of the top of the screenshot (scripts/feature-shots/thumbs.mjs); the full one opens on tap. */}
                      {/* eslint-disable-next-line @next/next/no-img-element -- static screenshots */}
                      <img src={`/demo/features/${lang}/${k}.webp?v=${SHOTS_V}`} alt={title} loading="lazy" decoding="async" width={400} height={615}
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

      <section id="feedback" className="scroll-mt-20 space-y-4" data-testid="feedback">
        <div>
          <h2 className="text-2xl font-bold">{d.fbTitle}</h2>
          <p className="mt-1 text-sm text-ink-2">{d.fbHint}</p>
        </div>
        {fbNote && <p role={fb === "sent" ? "status" : "alert"} data-testid="feedback-note"
          className={`rounded-xl p-3 font-semibold ${fb === "sent" ? "bg-palm/10 text-palm" : "bg-danger/10 text-danger"}`}>{fbNote}</p>}
        {feedback.length === 0 ? <p className="card p-4 text-ink-2" data-testid="feedback-empty">{d.fbEmpty}</p> : (
          <ul className="space-y-3">
            {feedback.map((f) => (
              <li key={f.id} className="card space-y-2 p-4" data-testid="feedback-item">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-bold" dir="auto">{f.name}</span>
                  <span className="chip">{d[`who_${f.who}` as keyof typeof d]}</span>
                  <StarsLine stars={f.stars} />
                </p>
                {(f.link || f.about) && <p className="text-sm text-ink-2">{f.link && d[`link_${f.link}` as keyof typeof d]}{f.link && f.about && " · "}{f.about && <span dir="auto">{f.about}</span>}</p>}
                <p className="leading-relaxed" dir="auto">{f.shown}</p>
                {f.shown !== f.text && <details className="text-sm text-ink-2"><summary className="cursor-pointer">{d.fbOriginal}</summary><p dir="auto" className="mt-1">{f.text}</p></details>}
                {f.tried && <p className="text-sm text-ink-2"><span className="font-semibold">{d.fbTried}</span> {f.tried.split(",").map((k) => d[`f_${k}T` as keyof typeof d] ?? k).join(" · ")}</p>}
                {f.media_kind === "image" && (
                  // eslint-disable-next-line @next/next/no-img-element -- tester upload, already resized
                  <img src={`/api/feedback/media/${f.media}`} alt="" loading="lazy" className="max-h-96 rounded-xl border border-line" />
                )}
                {f.media_kind === "video" && <video src={`/api/feedback/media/${f.media}`} controls playsInline preload="none" className="max-h-[28rem] w-full rounded-xl border border-line bg-surface-2" />}
                <p className="text-xs text-ink-2" dir="ltr">{f.created_at.slice(0, 10)}</p>
              </li>
            ))}
          </ul>
        )}
        <FeedbackForm l={d} who={FEEDBACK_WHO.map((w) => [w, d[`who_${w}` as keyof typeof d]])}
          links={FEEDBACK_LINKS.map((k) => [k, d[`link_${k}` as keyof typeof d]])} tried={FEEDBACK_TRIED.map((k) => [k, d[`f_${k}T` as keyof typeof d]])} />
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

      <div className="card space-y-2 p-5" data-testid="demo-team">
        <h2 className="text-xl font-bold">{d.teamTitle}</h2>
        <ul className="space-y-1">
          <li><span className="font-semibold">{team[0]}</span> <span className="text-ink-2">· {d.teamLead}</span></li>
          <li className="font-semibold">{team[1]}</li>
        </ul>
        <p className="text-sm"><a href={REPO} target="_blank" rel="noopener" className="underline" dir="ltr">github.com/Edtech-Ascend/rafeeq-al-dhafra</a></p>
      </div>

      <p className="text-sm text-ink-2">{d.facts}</p>
      {samples && <p className="text-xs text-ink-2">{d.sample}</p>}
    </section>
  );
}
