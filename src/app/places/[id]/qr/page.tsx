import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { PrintButton } from "@/components/PrintButton";
import { APP } from "@/lib/config";
import { currentUser } from "@/lib/server/auth";
import { getPlace } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { publicOrigin } from "@/lib/server/origin";

export const metadata = { title: "QR code" };

export default async function QrPage({ params }: PageProps<"/places/[id]/qr">) {
  const id = Number((await params).id);
  const place = Number.isInteger(id) ? getPlace(id) : null;
  if (!place) notFound();
  const user = await currentUser();
  if (!user) redirect(`/signin?next=/places/${id}/qr`);
  if (user.id !== place.owner_id) notFound();
  const { t } = await locale();
  const url = `${await publicOrigin()}/places/${place.id}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a2118", light: "#ffffff" } });

  return (
    <section>
      <div className="no-print">
        <h1 className="text-2xl font-bold">{t.qr.title}</h1>
        <p className="mt-1 text-ink-2">{t.qr.help}</p>
        <PrintButton label={t.qr.print} />
      </div>
      <div className="mt-6 flex flex-wrap items-start justify-center gap-6">
        {/* A6 card: 105 x 148 mm */}
        <figure aria-label={t.qr.card} className="flex h-[148mm] w-[105mm] max-w-full flex-col items-center justify-between rounded-xl border-2 border-ink bg-white p-[8mm] text-center text-[#2a2118]">
          <div>
            <p className="text-sm font-semibold">{APP.nameAr} · {APP.name}</p>
            <p className="mt-2 text-2xl font-bold" dir="auto">{place.name}</p>
          </div>
          <div className="w-[70mm]" dangerouslySetInnerHTML={{ __html: svg }} />
          <div>
            <p className="text-lg font-bold">{t.qr.scan}</p>
            <p className="text-sm">امسح للطلب · Scan to order</p>
          </div>
        </figure>
        {/* Sticker: 50 x 50 mm */}
        <figure aria-label={t.qr.sticker} className="flex h-[50mm] w-[50mm] flex-col items-center justify-center rounded-full border-2 border-ink bg-white p-[5mm] text-[#2a2118]">
          <div className="w-[30mm]" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="mt-1 text-[9px] font-bold">{APP.name}</p>
        </figure>
      </div>
      <p className="no-print mt-4 break-all text-center text-xs text-ink-2" dir="ltr">{url}</p>
    </section>
  );
}
