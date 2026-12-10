import Link from "next/link";
import { acceptHelpRequest, moveHelpRequest } from "@/app/actions";
import { DirectionsButton } from "@/components/DirectionsSheet";
import { HelpForm } from "@/components/HelpForm";
import { Icon } from "@/components/Icon";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PushButton } from "@/components/PushButton";
import { RateForm } from "@/components/RateForm";
import { SignInPrompt } from "@/components/SignInPrompt";
import { HELP_ICON, HELP_KINDS, isHelpKind } from "@/lib/help";
import { fmt, type Messages } from "@/lib/i18n";
import { currentUser } from "@/lib/server/auth";
import { TrustBadge } from "@/components/TrustBadge";
import { trustOf } from "@/lib/server/trust";
import { helpForHelper, helpOfVisitor, isHelper, markSeenByHelper, markSeenByVisitor, reachOf, type HelpRow, type Reach } from "@/lib/server/help";
import { locale } from "@/lib/server/locale";
import { reviewedIds, userStats } from "@/lib/server/reviews";
import { rateLabels } from "@/lib/rate-labels";
import { RatingBadge } from "@/components/Stars";
import { translate } from "@/lib/server/translate";
import { isLang } from "@/lib/i18n/languages";

export const metadata = { title: "Help" };

const STATUS_STYLE: Record<string, string> = {
  open: "bg-dune/15 text-dune",
  accepted: "bg-palm/15 text-palm",
  done: "bg-surface-2 text-ink-2",
  cancelled: "bg-surface-2 text-ink-2",
};

async function RequestCard({ h, t, lang, as, canRate, rated, reach }: { h: HelpRow; t: Messages; lang: string; as: "visitor" | "helper"; canRate?: boolean; rated?: boolean; reach?: Reach }) {
  const status = t.help[`status_${h.status}` as keyof Messages["help"]];
  const note = h.note && isLang(h.lang) && isLang(lang) ? await translate(h.note, h.lang, lang, "", { quick: true }) : null;
  return (
    <li className="card space-y-3 p-4" data-testid="help-request">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold"><span aria-hidden="true">{HELP_ICON[h.kind]}</span> {t.help[h.kind]}</p>
          {as === "helper" && <p className="text-sm text-ink-2">{fmt(t.help.from, { name: h.visitor_name })}</p>}
          {as === "helper" && <TrustBadge t={t} info={trustOf(h.visitor_id)} />}
          {as === "visitor" && h.helper_name && h.helper_id && h.status === "accepted" && (
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-palm">
              <Link href={`/u/${h.helper_id}`} className="underline">{fmt(t.help.by, { name: h.helper_name })}</Link>
              <RatingBadge stats={userStats(h.helper_id)} newLabel={t.rating.new} topLabel={t.rating.top} />
            </p>
          )}
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLE[h.status]}`}>{status}</span>
      </div>
      {as === "visitor" && h.status === "open" && (
        <p className="text-sm text-ink-2" data-testid="help-reach">
          {reach?.sent ? fmt(t.help.reach, { n: reach.sent, s: reach.seen }) : t.help.reachNone}
        </p>
      )}
      {note && (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm" dir="auto">
          {note.text}
          {note.ok && note.text !== h.note && <span className="mt-1 block text-xs text-ink-2" dir="auto">{h.note}</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {h.lat !== null && h.lng !== null && (
          <DirectionsButton lat={h.lat} lng={h.lng} name={t.help[h.kind]} label={t.map.directions} className="btn-quiet min-h-11 px-3 text-sm" />
        )}
        {h.status === "accepted" && h.chat_id && (
          <Link href={`/chat/${h.chat_id}`} className="btn-primary min-h-11 px-3 text-sm"><Icon name="chat" size={18} /> {t.help.openChat}</Link>
        )}
        {as === "helper" && h.status === "open" && (
          <form action={acceptHelpRequest}>
            <input type="hidden" name="id" value={h.id} />
            <button type="submit" className="btn-primary min-h-11 px-4 text-sm"><Icon name="check" size={18} /> {t.help.accept}</button>
          </form>
        )}
        {h.status === "accepted" && (
          <form action={moveHelpRequest}>
            <input type="hidden" name="id" value={h.id} />
            <input type="hidden" name="to" value="done" />
            <button type="submit" className="btn-quiet min-h-11 px-3 text-sm">{t.help.done}</button>
          </form>
        )}
        {as === "visitor" && (h.status === "open" || h.status === "accepted") && (
          <form action={moveHelpRequest}>
            <input type="hidden" name="id" value={h.id} />
            <input type="hidden" name="to" value="cancelled" />
            <button type="submit" className="btn-quiet min-h-11 px-3 text-sm">{t.help.cancel}</button>
          </form>
        )}
      </div>
      {canRate && h.helper_name && <RateForm source="help" id={h.id} name={h.helper_name} labels={rateLabels(t)} />}
      {rated && <p className="text-sm font-semibold text-palm"><Icon name="check" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.rating.thanks}</p>}
    </li>
  );
}

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const sp = await searchParams;
  const [{ lang, t }, user] = await Promise.all([locale(), currentUser()]);
  const kind = isHelpKind(sp.kind) ? sp.kind : null;
  const mine = user ? helpOfVisitor(user.id) : [];
  const rated = user ? reviewedIds(user.id, "help") : new Set<number>();
  const helper = user && isHelper(user.roles) ? helpForHelper(user) : null;
  // Opening this page counts as seeing what is listed on it (shown to the sender and the team).
  if (user && helper) markSeenByHelper(user.id, helper.open.map((h) => h.id));
  if (user) markSeenByVisitor(user.id);
  const reach = reachOf(mine.filter((h) => h.status === "open").map((h) => h.id));

  return (
    <section className="space-y-5">
      {user && <LiveRefresh />}
      <div>
        <h1 className="text-2xl font-bold">{t.help.title}</h1>
        <p className="text-ink-2">{t.help.subtitle}</p>
      </div>

      {user && <PushButton t={t.chat} label={t.alerts.turnOn} />}
      {helper && <p className="-mt-3 text-sm text-ink-2">{t.alerts.hint}</p>}

      {sp.sent === "1" && <p role="status" className="card border-palm p-4 font-semibold text-palm"><Icon name="check" size={18} className="inline" /> {t.help.sent}</p>}

      {kind ? (
        <>
          <Link href="/help" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2 hover:text-palm"><Icon name="back" size={18} flip /> {t.app.back}</Link>
          {user ? <HelpForm t={t} kind={kind} /> : <SignInPrompt t={t} next={`/help?kind=${kind}`} />}
        </>
      ) : (
        <ul className="grid grid-cols-2 gap-2" data-testid="help-kinds" data-guide="help-kinds">
          {HELP_KINDS.map((k) => (
            <li key={k} className={k === "other" ? "col-span-2" : ""}>
              <Link href={`/help?kind=${k}`} className="card flex h-full min-h-28 flex-col gap-1 p-4">
                <span aria-hidden="true" className="text-3xl">{HELP_ICON[k]}</span>
                <span className="font-bold leading-tight">{t.help[k]}</span>
                <span className="text-xs text-ink-2">{t.help[`${k}Hint` as keyof Messages["help"]]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link href="/sos" className="flex min-h-12 items-center gap-2 rounded-2xl border border-danger/40 px-4 text-sm font-semibold text-danger transition hover:bg-danger/10">
        <Icon name="sos" size={18} /> {t.help.emergencyNote}
      </Link>

      {helper && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.help.forYou}</h2>
          {helper.mine.length + helper.open.length === 0 ? (
            <p className="card p-4 text-ink-2">{t.help.forYouEmpty}</p>
          ) : (
            <ul className="space-y-3">
              {[...helper.mine, ...helper.open].map((h) => <RequestCard key={h.id} h={h} t={t} lang={lang} as="helper" />)}
            </ul>
          )}
        </div>
      )}

      {mine.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.help.mine}</h2>
          <ul className="space-y-3">{mine.map((h) => <RequestCard key={h.id} h={h} t={t} lang={lang} as="visitor" canRate={h.status === "done" && !rated.has(h.id)} rated={rated.has(h.id)} reach={reach.get(h.id)} />)}</ul>
        </div>
      )}
    </section>
  );
}
