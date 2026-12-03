import { Icon } from "@/components/Icon";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Emergency" };

export default async function Sos() {
  const { t } = await locale();
  const numbers = [
    { n: "999", label: t.sos.police },
    { n: "998", label: t.sos.ambulance },
    { n: "997", label: t.sos.fire },
    { n: "901", label: t.sos.nonEmergency },
  ];
  return (
    <section>
      <h1 className="text-2xl font-bold">{t.sos.title}</h1>
      <p className="mt-1 text-ink-2">{t.sos.hint}</p>
      <ul className="mt-4 space-y-3">
        {numbers.map((x) => (
          <li key={x.n}>
            <a href={`tel:${x.n}`} className="card flex min-h-16 items-center justify-between px-4">
              <span className="text-lg font-semibold">{x.label}</span>
              <span className="inline-flex items-center gap-2 text-2xl font-bold text-danger" dir="ltr">
                <Icon name="phone" /> {x.n}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
