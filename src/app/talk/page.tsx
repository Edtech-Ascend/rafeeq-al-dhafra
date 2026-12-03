import { Interpreter } from "@/components/Interpreter";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Talk face to face" };

export default async function Talk() {
  const { lang, t } = await locale();
  return (
    <section className="space-y-3">
      <div>
        <h1 className="text-2xl font-bold">{t.voice.title}</h1>
        <p className="text-sm text-ink-2">{t.voice.hint}</p>
      </div>
      <Interpreter t={t} myLang={lang} />
    </section>
  );
}
