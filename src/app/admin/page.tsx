import Link from "next/link";
import { approveProvider, hideReview } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SignInPrompt } from "@/components/SignInPrompt";
import { fmt, type Messages } from "@/lib/i18n";
import { approvedProviders, isAdmin, pendingProviders, type PendingUser } from "@/lib/server/admin";
import { currentUser } from "@/lib/server/auth";
import { locale } from "@/lib/server/locale";
import { latestReviews } from "@/lib/server/reviews";

export const metadata = { title: "Team" };

function Row({ u, t, approved }: { u: PendingUser; t: Messages; approved: boolean }) {
  const roles = (JSON.parse(u.roles) as (keyof Messages["roles"])[]).filter((r) => r !== "visitor");
  return (
    <li className="card space-y-2 p-4" data-testid="provider">
      <div className="flex items-center gap-3">
        <Avatar name={u.name} photo={u.photo} id={u.id} size={44} />
        <div className="min-w-0 flex-1">
          <Link href={`/u/${u.id}`} className="font-bold underline" dir="auto">{u.name}</Link>
          <p className="text-sm text-ink-2"><a href={`tel:${u.phone}`} dir="ltr">{u.phone}</a> · {fmt(t.admin.places, { n: u.places })}</p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-1">{roles.map((r) => <li key={r} className="chip text-xs">{t.roles[r]}</li>)}</ul>
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        {u.id_verified && <span className="text-palm">✓ {t.rating.verifiedId}</span>}
        {u.phone_verified === 1 && <span className="text-palm">✓ {t.rating.verifiedPhone}</span>}
      </div>
      {u.bio && <p className="text-sm" dir="auto">{u.bio}</p>}
      <form action={approveProvider}>
        <input type="hidden" name="id" value={u.id} />
        <input type="hidden" name="on" value={approved ? "0" : "1"} />
        <button type="submit" className={`${approved ? "btn-quiet" : "btn-primary"} w-full`}>{approved ? t.admin.hide : t.admin.approve}</button>
      </form>
    </li>
  );
}

export default async function Admin() {
  const [{ t }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) return <SignInPrompt t={t} next="/admin" />;
  if (!isAdmin(user)) return <p className="card p-5 text-center text-ink-2">{t.admin.notAllowed}</p>;
  const pending = pendingProviders();
  const approved = approvedProviders();
  const recent = latestReviews();
  return (
    <section className="space-y-5">
      <LiveRefresh />
      <div>
        <h1 className="text-2xl font-bold">{t.admin.title}</h1>
        <p className="text-sm text-ink-2">{t.admin.hint}</p>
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
                </p>
                {r.text && <p className="text-ink-2" dir="auto">{r.text}</p>}
              </div>
              <form action={hideReview}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="on" value={r.hidden ? "0" : "1"} />
                <button type="submit" className="btn-quiet min-h-10 px-3 text-sm">{r.hidden ? t.admin.showReview : t.admin.hideReview}</button>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
