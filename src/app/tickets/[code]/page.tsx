import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { cancelTicket, checkInTicket } from "@/app/actions";
import { whenLabel } from "@/components/Experiences";
import { DirectionsButton } from "@/components/DirectionsSheet";
import { Icon } from "@/components/Icon";
import { LiveRefresh } from "@/components/LiveRefresh";
import { fmt, type Messages } from "@/lib/i18n";
import { currentUser } from "@/lib/server/auth";
import { canCancel, ticketByCode } from "@/lib/server/experiences";
import { locale } from "@/lib/server/locale";
import { publicOrigin } from "@/lib/server/origin";
import { translate } from "@/lib/server/translate";

export const metadata = { title: "Ticket" };

const STATUS_STYLE: Record<string, string> = {
  booked: "bg-palm/15 text-palm",
  checkedin: "bg-surface-2 text-ink-2",
  cancelled: "bg-danger/10 text-danger",
};

// The QR on a ticket opens this same page. Only the visitor and the place owner may see it;
// the owner gets a "Check in" button, so scanning with the phone camera is the whole check-in.
export default async function TicketPage({ params }: PageProps<"/tickets/[code]">) {
  const { code } = await params;
  const user = await currentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/tickets/${code}`)}`);
  const ticket = ticketByCode(code);
  if (!ticket || (user.id !== ticket.visitor_id && user.id !== ticket.owner_id)) notFound();
  const { t, lang } = await locale();
  const isOwner = user.id === ticket.owner_id;
  const title = await translate(ticket.title, ticket.lang, lang, "", { quick: true });
  const svg = await QRCode.toString(`${await publicOrigin()}/tickets/${code}`, {
    type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a2118", light: "#ffffff" },
  });
  const status = t.exp[`status_${ticket.status}` as keyof Messages["exp"]];

  return (
    <section className="mx-auto max-w-md space-y-4" data-testid="ticket">
      <LiveRefresh />
      <Link href="/bookings" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink-2 hover:text-palm"><Icon name="back" size={18} flip /> {t.orders.title}</Link>
      <h1 className="text-2xl font-bold">{t.exp.ticket}</h1>
      <div className="card space-y-3 p-5 text-center">
        <p className="font-bold" dir="auto">{ticket.place_icon} {ticket.place_name}</p>
        <p className="text-lg font-bold" dir="auto">{title.text}</p>
        <p><span className="text-ink-2">{t.exp.when}:</span> <strong>{whenLabel(ticket.starts_at, lang)}</strong></p>
        <p>
          {t.exp.people}: <strong>{ticket.people}</strong> · {fmt(t.app.aed, { amount: ticket.people * ticket.price_aed })}
        </p>
        <p className="text-sm text-ink-2">{t.exp.total}</p>
        <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${STATUS_STYLE[ticket.status]}`} data-testid="ticket-status">{status}</span>
        {ticket.status === "booked" && !isOwner && (
          <>
            <div className="mx-auto w-56 rounded-xl bg-white p-2" aria-label="QR" dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="text-sm font-semibold">{t.exp.showQr}</p>
          </>
        )}
        {isOwner && <p className="text-sm">{fmt(t.orders.from, { name: ticket.visitor_name })}</p>}
      </div>
      {isOwner && ticket.status === "booked" && (
        <form action={checkInTicket}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn-primary w-full" data-testid="checkin">{t.exp.checkIn}</button>
        </form>
      )}
      {isOwner && ticket.status === "checkedin" && <p role="status" className="text-center font-semibold text-palm">✓ {t.exp.checkedIn}</p>}
      {!isOwner && (
        <DirectionsButton lat={ticket.lat} lng={ticket.lng} name={ticket.place_name} label={t.map.directions} className="btn-quiet w-full" />
      )}
      {!isOwner && canCancel(ticket) && (
        <form action={cancelTicket}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn-quiet w-full text-danger">{t.exp.cancel}</button>
        </form>
      )}
    </section>
  );
}
