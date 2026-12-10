import { EmergencyPicker } from "@/components/EmergencyPicker";
import { Icon } from "@/components/Icon";
import { getMessages } from "@/lib/i18n";
import { QUICK_NUMBERS } from "@/lib/emergency";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Emergency" };

export default async function Sos() {
  const { lang, t } = await locale();
  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-danger">{t.sos.title}</h1>
        <p className="mt-1 text-ink-2">{t.sos.hint}</p>
      </div>
      <div className="grid grid-cols-3 gap-2" data-guide="sos-numbers">
        {QUICK_NUMBERS.map((x) => (
          <a key={x.n} href={`tel:${x.n}`} className="card flex min-h-20 flex-col items-center justify-center gap-1 p-2 text-center">
            <span className="inline-flex items-center gap-1 text-2xl font-bold text-danger" dir="ltr"><Icon name="phone" size={18} /> {x.n}</span>
            <span className="text-xs font-semibold">{t.sos[x.key]}</span>
          </a>
        ))}
      </div>
      <div data-guide="sos-picker"><EmergencyPicker t={t.sos} ar={getMessages("ar").sos} en={getMessages("en").sos} lang={lang} loc={t.loc} /></div>
      <p className="text-xs text-ink-2">
        <a href="https://u.ae/en/information-and-services/justice-safety-and-the-law/handling-emergencies" target="_blank" rel="noopener noreferrer" className="underline">{t.sos.source}</a>
      </p>
    </section>
  );
}
