import Link from "next/link";
import { demoSignIn } from "@/app/actions";
import { Icon, type IconName } from "@/components/Icon";
import { db } from "@/lib/server/db";
import { locale } from "@/lib/server/locale";
import { fillMissing } from "@/lib/server/translate";
import { en } from "@/lib/i18n/en";
import QRCode from "qrcode";
import { FilePick } from "@/components/FilePick";
import { InstallButton } from "@/components/InstallButton";
import { StarsLine } from "@/components/Stars";
import { listFeedback, TRIED } from "@/lib/server/feedback";
import { publicOrigin } from "@/lib/server/origin";

const REPO = "https://github.com/Edtech-Ascend/rafeeq-al-dhafra";

// Bump when the feature screenshots are re-made, so browsers fetch the new ones.
const SHOTS_V = 1;
// Bump when the story videos (public/demo/media/<lang>/story.mp4) change.
const STORY_V = 1;

export const metadata = {
  title: "Demo for judges",
  description: "A companion app for visitors to Al Dhafra: local families, real experiences, talk in any language.",
};

// The page judges open first: what Rafeeq is, one-tap demo accounts, and a short guided tour.
// Also the one link for the hackathon (/showcase lands here): app, install, video, screens, tester feedback, team and code.
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { t, lang } = await locale();
  const q = await searchParams;
  const off = q.off === "1";
  const fb = typeof q.fb === "string" ? q.fb : "";
  const [d, s] = await Promise.all([fillMissing(t.demo, en.demo, lang), fillMissing(t.show, en.show, lang)]);
  const origin = await publicOrigin();
  const qr = await QRCode.toString(`${origin}/`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a2118", light: "#ffffff" } });
  const testers = listFeedback("shown");
  const fbNote = fb ? s[`fb_${fb}` as keyof typeof s] ?? s.fb_bad : "";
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
  const doc: [string, string][] = [
    [d.docProblemT, d.docProblem], [d.docSolutionT, d.docSolution], [d.docBuiltT, d.docBuilt], [d.docTechT, d.docTech], [d.docNextT, d.docNext],
  ];

  return (
    <section className="mx-auto max-w-3xl space-y-6" data-testid="demo">

      <header className="space-y-3">
        <p className="chip">{d.badge}</p>
        <h1 className="text-3xl font-bold lg:text-4xl">{d.title}</h1>
        <p className="text-lg leading-relaxed text-ink-2">{d.lead}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="btn-primary" data-testid="open-app">{s.openApp}</Link>
          <span className="flex items-center gap-3">
            <span className="block size-24 shrink-0 overflow-hidden rounded-xl border border-line bg-white p-1" dangerouslySetInnerHTML={{ __html: qr }} />
            <span className="text-sm text-ink-2">{s.scanHint}<span className="mt-1 block font-semibold text-ink" dir="ltr">{origin.replace(/^https?:\/\//, "")}</span></span>
          </span>
        </div>
        <nav aria-label={d.title} className="flex flex-wrap gap-2 border-t border-line pt-3" data-testid="demo-nav">
          {([["tour", s.navApp], ["install", s.navInstall], ["video", s.navVideo], ["features", s.navScreens], ["feedback", s.navFeedback], ["team", s.navTeam]] as const).map(([id, label]) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1 text-sm font-semibold hover:border-palm">{label}</a>
          ))}
        </nav>
      </header>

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

      <div id="tour" className="scroll-mt-20">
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

      <div id="video" className="scroll-mt-20">
        <h2 className="mb-1 text-xl font-bold">{d.storyTitle}</h2>
        <p className="mb-3 text-sm text-ink-2">{d.storyHint}</p>
        {/* Story video (text and music, no voice), also one per language. */}
        <video key={`story-${lang}`} src={`/demo/media/${lang}/story.mp4?v=${STORY_V}`} poster={`/demo/media/${lang}/story.jpg?v=${STORY_V}`} controls playsInline preload="metadata"
          className="block aspect-video w-full rounded-[20px] border border-line bg-surface-2" data-testid="demo-story" />
      </div>

      <section id="features" data-testid="features" className="scroll-mt-20 space-y-6">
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

      <section id="feedback" className="scroll-mt-20 space-y-4" data-testid="feedback">
        <div>
          <h2 className="text-2xl font-bold">{s.fbTitle}</h2>
          <p className="mt-1 text-sm text-ink-2">{s.fbHint}</p>
        </div>
        {testers.length === 0 ? <p className="card p-4 text-ink-2" data-testid="feedback-empty">{s.fbEmpty}</p> : (
          <ul className="space-y-3">
            {testers.map((f) => (
              <li key={f.id} className="card space-y-2 p-4" data-testid="feedback-item">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p><span className="font-bold" dir="auto">{f.name}</span> <span className="text-sm text-ink-2" dir="auto">· {f.who}</span></p>
                  <StarsLine stars={f.stars} />
                </div>
                {f.tried && <ul className="flex flex-wrap gap-1">{f.tried.split(",").map((k) => <li key={k} className="chip">{s[`tried_${k}` as keyof typeof s]}</li>)}</ul>}
                <p className="whitespace-pre-line leading-relaxed" dir="auto">{f.text}</p>
                {f.media_kind === "photo" && (
                  // eslint-disable-next-line @next/next/no-img-element -- tester upload
                  <img src={`/api/feedback/media/${f.media}`} alt={f.name} loading="lazy" className="max-h-96 rounded-xl border border-line" />
                )}
                {f.media_kind === "video" && <video src={`/api/feedback/media/${f.media}`} controls playsInline preload="metadata" className="max-h-96 w-full rounded-xl border border-line bg-surface-2" />}
                <p className="text-xs text-ink-2" dir="ltr">{f.created_at.slice(0, 10)}</p>
              </li>
            ))}
          </ul>
        )}

        <form action="/api/feedback" method="post" encType="multipart/form-data" className="card space-y-4 p-5" data-testid="feedback-form">
          <h3 className="text-lg font-bold">{s.fbFormTitle}</h3>
          {fbNote && <p role={fb === "sent" ? "status" : "alert"} className={`text-sm font-semibold ${fb === "sent" ? "text-palm" : "text-danger"}`} data-testid="feedback-note">{fbNote}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="fb-name" className="label">{s.fbName} *</label>
              <input id="fb-name" name="name" required maxLength={80} className="field" dir="auto" autoComplete="name" />
            </div>
            <div>
              <label htmlFor="fb-who" className="label">{s.fbWho} *</label>
              <input id="fb-who" name="who" required minLength={3} maxLength={400} className="field" dir="auto" aria-describedby="fb-who-hint" />
              <p id="fb-who-hint" className="mt-1 text-xs text-ink-2">{s.fbWhoHint}</p>
            </div>
          </div>
          <fieldset className="min-w-0">
            <legend className="label">{s.fbTried}</legend>
            <div className="flex flex-wrap gap-2">
              {TRIED.map((k) => (
                <label key={k} className="slot-chip flex-row items-center gap-2">
                  <input type="checkbox" name="tried" value={k} className="accent-palm" /> {s[`tried_${k}`]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className="label">{s.fbStars} *</legend>
            <div className="flex gap-2" dir="ltr">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="slot-chip min-w-12 flex-row items-center gap-1">
                  <input type="radio" name="stars" value={n} required className="sr-only" />
                  {n} <span aria-hidden="true" className="text-dune">★</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="fb-text" className="label">{s.fbText} *</label>
            <textarea id="fb-text" name="text" required minLength={3} maxLength={3000} rows={4} className="field py-3" dir="auto" placeholder={s.fbTextHint} />
          </div>
          <FilePick id="fb-media" name="media" accept="image/*,video/*" label={s.fbMedia} hint={s.fbMediaHint} />
          <div>
            <label htmlFor="fb-contact" className="label">{s.fbContact}</label>
            <input id="fb-contact" name="contact" maxLength={120} className="field" dir="ltr" autoComplete="tel" aria-describedby="fb-contact-hint" />
            <p id="fb-contact-hint" className="mt-1 text-xs text-ink-2">{s.fbContactHint}</p>
          </div>
          {/* Left empty by people; bots that fill every field are dropped. */}
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="agree" value="1" required className="mt-1 accent-palm" /> {s.fbAgree}
          </label>
          <button type="submit" className="btn-primary" data-testid="feedback-send">{s.fbSend}</button>
        </form>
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

      <section id="team" className="card scroll-mt-20 space-y-3 p-5" data-testid="team">
        <h2 className="text-xl font-bold">{s.teamTitle}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          <li><span className="block font-bold">{s.name1}</span><span className="text-sm text-ink-2">{s.leader}</span></li>
          <li><span className="block font-bold">{s.name2}</span><span className="text-sm text-ink-2">{s.member}</span></li>
        </ul>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
          <a href={REPO} target="_blank" rel="noopener" className="btn-quiet" data-testid="repo">{s.code}</a>
          <span className="text-sm text-ink-2">{s.codeHint}</span>
        </div>
      </section>

      <p className="text-sm text-ink-2">{d.facts}</p>
      {samples && <p className="text-xs text-ink-2">{d.sample}</p>}
    </section>
  );
}
