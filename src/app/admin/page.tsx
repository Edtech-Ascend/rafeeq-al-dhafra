import Link from "next/link";
import { approveProvider, feedbackStatus, hideReview, teamAction } from "@/app/actions";
import { listFeedback } from "@/lib/server/feedback";
import { frozenUsers, openReports, sharedDevices } from "@/lib/server/trust";
import { Avatar } from "@/components/Avatar";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SignInPrompt } from "@/components/SignInPrompt";
import { fmt, type Messages } from "@/lib/i18n";
import { adminAccounts, approvedProviders, isAdmin, newVisitors, pendingProviders, type PendingUser } from "@/lib/server/admin";
import { currentUser } from "@/lib/server/auth";
import { locale } from "@/lib/server/locale";
import { latestReviews } from "@/lib/server/reviews";
import { helpForTeam } from "@/lib/server/help";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Team" };

function Row({ u, t, approved, visitor }: { u: PendingUser; t: Messages; approved: boolean; visitor?: boolean }) {
  const roles = (JSON.parse(u.roles) as (keyof Messages["roles"])[]).filter((r) => r !== "visitor");
  return (
    <li className="card space-y-2 p-4" data-testid="provider">
      <div className="flex items-center gap-3">
        <Avatar name={u.name} photo={u.photo} id={u.id} size={44} />
        <div className="min-w-0 flex-1">
          <Link href={`/u/${u.id}`} className="font-bold underline" dir="auto">{u.name}</Link>
          <p className="text-sm text-ink-2"><a href={`tel:${u.phone}`} dir="ltr">{u.phone}</a> · {visitor ? <span dir="ltr">{u.created_at.slice(0, 16)}</span> : fmt(t.admin.places, { n: u.places })}</p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1">{roles.map((r) => <li key={r} className="chip text-xs">{t.roles[r]}</li>)}</ul>
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {u.id_verified && <span className="text-palm">✓ {t.rating.verifiedId}</span>}
        {u.phone_verified === 1 && <span className="text-palm">✓ {t.rating.verifiedPhone}</span>}
        {u.team_verified === 1 && <span className="text-palm">✓ {t.trust.teamVerified}</span>}
      </div>
      {u.bio && <p className="text-sm" dir="auto">{u.bio}</p>}
      <div className="flex flex-wrap gap-2">
        {!visitor && <form action={approveProvider}>
          <input type="hidden" name="id" value={u.id} />
          <input type="hidden" name="on" value={approved ? "0" : "1"} />
          <button type="submit" className={`${approved ? "btn-quiet" : "btn-primary"} min-h-10 px-4 text-sm`}>{approved ? t.admin.hide : t.admin.approve}</button>
        </form>}
        <Team id={u.id} act="verify" on={!u.team_verified} label={u.team_verified ? t.trust.unverify : t.trust.verify} />
        <Team id={u.id} act="ban" on label={t.trust.ban} danger />
      </div>
    </li>
  );
}

function Team({ id, act, on, label, danger }: { id: number; act: string; on: boolean; label: string; danger?: boolean }) {
  return (
    <form action={teamAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="do" value={act} />
      <input type="hidden" name="on" value={on ? "1" : "0"} />
      <button type="submit" className={`btn-quiet min-h-10 px-3 text-sm ${danger ? "text-danger" : ""}`}>{label}</button>
    </form>
  );
}

function FbButton({ id, to, label, primary }: { id: number; to: string; label: string; primary?: boolean }) {
  return (
    <form action={feedbackStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={to} />
      <button type="submit" className={`${primary ? "btn-primary" : "btn-quiet"} min-h-10 px-4 text-sm`}>{label}</button>
    </form>
  );
}

export default async function Admin() {
  const [{ t }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) return <SignInPrompt t={t} next="/admin" />;
  if (!isAdmin(user)) return <p className="card p-5 text-center text-ink-2">{t.admin.notAllowed}</p>;
  const pending = pendingProviders();
  const admins = adminAccounts();
  const adminIds = new Set(admins.map((a) => a.id));
  const approved = approvedProviders().filter((u) => !adminIds.has(u.id));
  const visitors = newVisitors().filter((u) => !adminIds.has(u.id));
  const recent = latestReviews();
  const reports = openReports();
  const paused = frozenUsers();
  const shared = sharedDevices();
  const requests = helpForTeam();
  const feedback = listFeedback();
  return (
    <section className="space-y-5">
      <LiveRefresh />
      <div>
        <h1 className="text-2xl font-bold">{t.admin.title}</h1>
        <p className="text-sm text-ink-2">{t.admin.hint}</p>
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold">{t.trust.reports} ({reports.length})</h2>
        {reports.length === 0 ? <p className="card p-4 text-ink-2">{t.trust.noReports}</p> : (
          <ul className="space-y-2">
            {reports.map((r) => (
              <li key={r.id} className="card space-y-2 p-3 text-sm" data-testid="report-row">
                <p className="font-semibold"><Icon name="flag" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.trust[`kind_${r.kind}` as keyof Messages["trust"]] ?? r.kind}</p>
                <p>
                  <Link href={`/u/${r.reporter_id}`} className="underline" dir="auto">{r.reporter_name}</Link>
                  {r.target_id && <> → <Link href={`/u/${r.target_id}`} className="underline" dir="auto">{r.target_name}</Link></>}
                  {r.place_id && <> · <Link href={`/places/${r.place_id}`} className="underline" dir="auto">{r.place_name}</Link></>}
                </p>
                {r.note && <p className="text-ink-2" dir="auto">{r.note}</p>}
                <div className="flex flex-wrap gap-2">
                  <Team id={r.id} act="close" on label={t.trust.close} />
                  {r.target_id && <Team id={r.target_id} act="freeze" on label={t.trust.freeze} />}
                  {r.target_id && <Team id={r.target_id} act="ban" on label={t.trust.ban} danger />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h2 className="mb-1 text-lg font-bold">{t.admin.requests} ({requests.length})</h2>
        <p className="mb-2 text-sm text-ink-2">{t.admin.requestsHint}</p>
        {requests.length === 0 ? <p className="card p-4 text-ink-2">{t.admin.none}</p> : (
          <ul className="space-y-2">
            {requests.map((h) => (
              <li key={h.id} className="card space-y-2 p-3 text-sm" data-testid="team-request">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{t.help[h.kind]}</span>
                  <Link href={`/u/${h.visitor_id}`} className="underline" dir="auto">{h.visitor_name}</Link>
                  <span className="chip text-xs">{t.help[`status_${h.status}` as keyof Messages["help"]]}</span>
                  <span className="text-ink-2" dir="ltr">{h.created_at.slice(5, 16)} UTC</span>
                </p>
                {h.helper_id && h.helper_name && (
                  <p className="font-semibold text-palm"><Link href={`/u/${h.helper_id}`} className="underline" dir="auto">{fmt(t.admin.acceptedBy, { name: h.helper_name })}</Link></p>
                )}
                {h.recipients.length === 0 ? (
                  <p className="font-semibold text-danger">{t.admin.noMatch}</p>
                ) : (
                  <ul className="flex flex-wrap gap-1">
                    {h.recipients.map((r) => (
                      <li key={r.user_id} className="chip text-xs" dir="auto">
                        <Link href={`/u/${r.user_id}`} className="underline">{r.name}</Link>
                        {" · "}{r.phones === 0 ? t.admin.alertsOff : r.delivered > 0 ? t.admin.alertSent : t.admin.alertFailed}
                        {" · "}<span className={r.seen_at ? "text-palm" : ""}>{r.seen_at ? t.admin.seen : t.admin.notSeen}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {paused.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.trust.paused}</h2>
          <ul className="space-y-2">
            {paused.map((u) => (
              <li key={u.id} className="card flex items-center justify-between gap-2 p-3 text-sm">
                <span><Link href={`/u/${u.id}`} className="font-semibold underline" dir="auto">{u.name}</Link> · {u.no_shows} {t.trust.noShow}
                  {u.banned ? <span className="chip ms-2">{t.trust.bannedChip}</span> : null}</span>
                {u.banned ? <Team id={u.id} act="ban" on={false} label={t.trust.unban} /> : <Team id={u.id} act="freeze" on={false} label={t.trust.unfreeze} />}
              </li>
            ))}
          </ul>
        </div>
      )}
      {shared.length > 0 && (
        <div>
          <h2 className="mb-1 text-lg font-bold">{t.trust.sharedDevices}</h2>
          <p className="mb-2 text-sm text-ink-2">{t.trust.sharedHint}</p>
          <ul className="space-y-2">
            {shared.map((d) => <li key={d.device} className="card p-3 text-sm" dir="auto">{d.n} · {d.names}</li>)}
          </ul>
        </div>
      )}
      <div>
        <h2 className="mb-2 text-lg font-bold">{t.admin.admins} ({admins.length})</h2>
        <ul className="space-y-2">
          {admins.map((a) => (
            <li key={a.phone} className="card flex items-center gap-3 p-3 text-sm" data-testid="admin">
              {a.id ? <Avatar name={a.name ?? ""} photo={a.photo ?? ""} id={a.id} size={36} /> : null}
              <span className="min-w-0 flex-1">
                {a.id ? <Link href={`/u/${a.id}`} className="font-semibold underline" dir="auto">{a.name}</Link> : <span className="text-ink-2">{t.admin.noAccount}</span>}
                {" · "}<a href={`tel:${a.phone}`} dir="ltr">{a.phone}</a>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold">{t.admin.pending} ({pending.length})</h2>
        {pending.length === 0 ? <p className="card p-4 text-ink-2">{t.admin.none}</p> : <ul className="space-y-3">{pending.map((u) => <Row key={u.id} u={u} t={t} approved={false} />)}</ul>}
      </div>
      <div>
        <h2 className="mb-2 text-lg font-bold">{t.admin.approved}</h2>
        <ul className="space-y-3">{approved.map((u) => <Row key={u.id} u={u} t={t} approved />)}</ul>
      </div>
      <div>
        <h2 className="mb-1 text-lg font-bold">{t.admin.visitors} ({visitors.length})</h2>
        <p className="mb-2 text-sm text-ink-2">{t.admin.visitorsHint}</p>
        {visitors.length === 0 ? <p className="card p-4 text-ink-2">{t.admin.none}</p> : <ul className="space-y-3">{visitors.map((u) => <Row key={u.id} u={u} t={t} approved visitor />)}</ul>}
      </div>
      <div data-testid="admin-feedback">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{t.show.adminTitle} ({feedback.length})</h2>
          <span className="flex gap-2">
            <a href="/api/feedback/export" className="btn-quiet min-h-10 px-3 text-sm" download>CSV</a>
            <a href="/api/feedback/export?format=json" className="btn-quiet min-h-10 px-3 text-sm" download>JSON</a>
          </span>
        </div>
        <p className="mb-2 text-sm text-ink-2">{t.show.adminHint}</p>
        {feedback.length === 0 ? <p className="card p-4 text-ink-2">{t.admin.none}</p> : (
          <ul className="space-y-2">
            {feedback.map((f) => (
              <li key={f.id} className={`card space-y-1 p-3 text-sm ${f.status === "hidden" ? "opacity-60" : ""}`} data-testid="admin-feedback-item">
                <p className="font-semibold">
                  <span aria-label={`${f.stars}/5`}>{"★".repeat(f.stars)}{"☆".repeat(5 - f.stars)}</span>{" "}
                  <span dir="auto">{f.name}</span> <span className="font-normal text-ink-2" dir="auto">· {f.who}</span>
                  <span className="chip ms-2">{t.show[`st_${f.status}`]}</span>
                </p>
                {f.tried && <p className="text-ink-2">{f.tried.split(",").map((k) => t.show[`tried_${k}` as keyof Messages["show"]]).join(" · ")}</p>}
                <p className="whitespace-pre-line" dir="auto">{f.text}</p>
                {f.contact && <p className="text-ink-2" dir="ltr">{f.contact}</p>}
                {f.media && <a href={`/api/feedback/media/${f.media}`} target="_blank" rel="noopener" className="underline">{f.media_kind === "video" ? t.show.navVideo : t.show.fbMedia}</a>}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {f.status !== "shown" && <FbButton id={f.id} to="shown" label={t.show.adminShow} primary />}
                  {f.status !== "hidden" && <FbButton id={f.id} to="hidden" label={t.show.adminHide} />}
                  <span className="text-xs text-ink-2" dir="ltr">{f.created_at.slice(0, 16)} · {f.lang}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h2 className="mb-1 text-lg font-bold">{t.admin.reviews}</h2>
        <p className="mb-2 text-sm text-ink-2">{t.admin.reviewsHint}</p>
        <ul className="space-y-2">
          {recent.map((r) => (
            <li key={r.id} className={`card flex items-start gap-3 p-3 ${r.hidden ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">
                  <span aria-label={`${r.stars}/5`}>{"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}</span>{" "}
                  <Link href={`/u/${r.author_id}`} className="underline" dir="auto">{r.author_name}</Link> → <Link href={`/u/${r.target_id}`} className="underline" dir="auto">{r.target_name}</Link>
                  {r.hidden ? <span className="chip ms-2">{t.admin.hidden}</span> : null}
                  {r.held ? <span className={`chip ms-2 ${r.held === "suspicious" ? "text-danger" : ""}`}>{r.held === "suspicious" ? t.trust.held_suspicious : t.trust.held_new}</span> : null}
                </p>
                {r.text && <p className="text-ink-2" dir="auto">{r.text}</p>}
              </div>
              <div className="flex flex-col gap-1">
                {(r.held || r.hidden) ? (
                  <form action={hideReview}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="on" value="0" />
                    <button type="submit" className="btn-quiet min-h-10 px-3 text-sm">{r.held ? t.trust.count : t.admin.showReview}</button>
                  </form>
                ) : null}
                {!r.hidden && (
                  <form action={hideReview}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="on" value="1" />
                    <button type="submit" className="btn-quiet min-h-10 px-3 text-sm">{t.admin.hideReview}</button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
