import Link from "next/link";
import { moveOrder, startChat } from "@/app/actions";
import { DirectionsButton } from "@/components/DirectionsSheet";
import { Icon } from "@/components/Icon";
import { LiveRefresh } from "@/components/LiveRefresh";
import { RateForm } from "@/components/RateForm";
import { SignInPrompt } from "@/components/SignInPrompt";
import { fmt, type Messages } from "@/lib/i18n";
import { NEXT_STATUS } from "@/lib/orders";
import { currentUser } from "@/lib/server/auth";
import { ordersForOwner, ordersOfVisitor, placesOwnedBy, type OrderRow } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { reviewedIds } from "@/lib/server/reviews";
import { rateLabels } from "@/lib/rate-labels";
import { trustOf, type TrustInfo } from "@/lib/server/trust";
import { TrustBadge } from "@/components/TrustBadge";
import { whenLabel } from "@/components/Experiences";
import { ticketsForOwner, ticketsOfVisitor, type Ticket } from "@/lib/server/experiences";

function TicketList({ list, t, lang, asOwner }: { list: Ticket[]; t: Messages; lang: string; asOwner: boolean }) {
  return (
    <ul className="space-y-2">
      {list.map((k) => (
        <li key={k.id}>
          <Link href={`/tickets/${k.code}`} className="card flex items-center justify-between gap-3 p-4 hover:border-palm" data-testid="ticket-link">
            <span className="min-w-0">
              <span className="block font-bold" dir="auto">{k.place_icon} {k.place_name}</span>
              <span className="block text-sm text-ink-2">
                {whenLabel(k.starts_at, lang)} · {k.people} × {asOwner ? k.visitor_name : fmt(t.app.aed, { amount: k.price_aed })}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold">{t.exp[`status_${k.status}` as keyof Messages["exp"]]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const metadata = { title: "Bookings" };

const STATUS_STYLE: Record<string, string> = {
  new: "bg-dune/15 text-dune",
  accepted: "bg-palm/15 text-palm",
  done: "bg-surface-2 text-ink-2",
  declined: "bg-danger/10 text-danger",
  noshow: "bg-danger/10 text-danger",
};

function OrderCard({ o, t, asOwner, otherId, canRate, rated, visitor }: { o: OrderRow; t: Messages; asOwner: boolean; otherId: number; canRate?: boolean; rated?: boolean; visitor?: TrustInfo }) {
  const status = t.orders[`status_${o.status}` as keyof Messages["orders"]];
  const actions = asOwner ? NEXT_STATUS[o.status] : [];
  const label: Record<string, string> = { accepted: t.orders.accept, declined: t.orders.decline, done: t.orders.done, noshow: t.trust.noShow };
  return (
    <li className="card space-y-3 p-4" data-testid="order">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold" dir="auto">{o.place_icon} {o.place_name}</p>
          {asOwner && <p className="text-sm text-ink-2">{fmt(t.orders.from, { name: o.visitor_name })}</p>}
          {visitor && <TrustBadge t={t} info={visitor} />}
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLE[o.status]}`}>{status}</span>
      </div>
      <ul className="text-sm">
        {o.items.map((i, k) => (
          <li key={k} className="flex justify-between gap-2">
            <span dir="auto">{i.qty} × {i.name}</span>
            <span>{fmt(t.app.aed, { amount: i.qty * i.price_aed })}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-line pt-2 font-bold">
        <span>{t.place.total}</span>
        <span>{fmt(t.app.aed, { amount: o.total_aed })}</span>
      </p>
      {o.note && <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm" dir="auto">{o.note}</p>}
      <div className="flex flex-wrap gap-2">
        {o.lat !== null && o.lng !== null && (
          <DirectionsButton lat={o.lat} lng={o.lng} name={t.orders.location} label={t.orders.location} className="btn-quiet min-h-11 px-3 text-sm" />
        )}
        <form action={startChat}>
          <input type="hidden" name="placeId" value={o.place_id} />
          <input type="hidden" name="otherId" value={otherId} />
          <button type="submit" className="btn-quiet min-h-11 px-3 text-sm"><Icon name="chat" size={18} /> {t.orders.chat}</button>
        </form>
        {actions.map((to) => (
          <form key={to} action={moveOrder}>
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="to" value={to} />
            <button type="submit" className={`${to === "declined" || to === "noshow" ? "btn-quiet" : "btn-primary"} min-h-11 px-4 text-sm`}>{label[to]}</button>
          </form>
        ))}
      </div>
      {canRate && <RateForm source="order" id={o.id} name={o.place_name} labels={rateLabels(t)} />}
      {rated && <p className="text-sm font-semibold text-palm"><Icon name="check" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.rating.thanks}</p>}
    </li>
  );
}

export default async function Bookings() {
  const [{ t, lang }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) {
    return (
      <section>
        <h1 className="mb-4 text-2xl font-bold">{t.orders.title}</h1>
        <SignInPrompt t={t} next="/bookings" />
      </section>
    );
  }
  const owns = placesOwnedBy(user.id).length > 0;
  const incoming = owns ? ordersForOwner(user.id) : [];
  const mine = ordersOfVisitor(user.id);
  const rated = reviewedIds(user.id, "order");
  const myTickets = ticketsOfVisitor(user.id);
  const placeTickets = owns ? ticketsForOwner(user.id) : [];
  return (
    <section className="space-y-6">
      <LiveRefresh />
      <h1 className="text-2xl font-bold">{t.orders.title}</h1>
      {owns && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.orders.incoming}</h2>
          {incoming.length === 0 ? (
            <p className="card p-4 text-ink-2">{t.orders.empty}</p>
          ) : (
            <ul className="space-y-3">{incoming.map((o) => <OrderCard key={o.id} o={o} t={t} asOwner otherId={o.visitor_id} visitor={trustOf(o.visitor_id)} />)}</ul>
          )}
        </div>
      )}
      {owns && placeTickets.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.exp.forMe}</h2>
          <TicketList list={placeTickets} t={t} lang={lang} asOwner />
        </div>
      )}
      {myTickets.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-bold">{t.exp.mine}</h2>
          <TicketList list={myTickets} t={t} lang={lang} asOwner={false} />
        </div>
      )}
      <div>
        <h2 className="mb-2 text-lg font-bold">{t.orders.mine}</h2>
        {mine.length === 0 ? (
          <div className="card space-y-3 p-5 text-center">
            <p className="font-semibold">{t.orders.empty}</p>
            <p className="text-sm text-ink-2">{t.orders.emptyHint}</p>
            <Link href="/map?kind=shop" className="btn-primary w-full">{t.home.familyShops}</Link>
          </div>
        ) : (
          <ul className="space-y-3">{mine.map((o) => <OrderCard key={o.id} o={o} t={t} asOwner={false} otherId={o.owner_id} canRate={o.status === "done" && !rated.has(o.id)} rated={rated.has(o.id)} />)}</ul>
        )}
      </div>
    </section>
  );
}
