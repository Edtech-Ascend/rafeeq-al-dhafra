import { setLanguage } from "@/app/actions";
import { LANGUAGES } from "@/lib/i18n/languages";
import { chosenLang, locale } from "@/lib/server/locale";

export const metadata = { title: "Language" };

export default async function LanguagePage({ searchParams }: PageProps<"/language">) {
  const { t } = await locale();
  const current = await chosenLang();
  const next = (await searchParams).next;
  return (
    <section>
      <h1 className="text-2xl font-bold">{t.welcome.title}</h1>
      <p className="mt-1 text-ink-2">{t.welcome.subtitle}</p>
      <form action={setLanguage} className="mt-5 grid grid-cols-2 gap-3">
        <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
        {LANGUAGES.map((l) => (
          <button
            key={l.code}
            type="submit"
            name="lang"
            value={l.code}
            lang={l.code}
            dir={l.dir}
            aria-pressed={current === l.code}
            className={`card flex min-h-16 items-center gap-3 px-4 text-start text-lg font-semibold ${
              current === l.code ? "border-palm ring-2 ring-palm/40" : ""
            }`}
          >
            <span aria-hidden="true" className="text-2xl">{l.flag}</span>
            <span>{l.name}</span>
          </button>
        ))}
      </form>
    </section>
  );
}
