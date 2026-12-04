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
            aria-pressed={current === l.code}
            className={`card flex min-h-16 items-center gap-3 px-4 text-start text-lg font-semibold ${
              current === l.code ? "border-palm ring-2 ring-palm/40" : ""
            }`}
          >
            {/* Picture flags: Windows does not draw flag emoji. Flags from flag-icons (MIT). */}
            <img src={`/flags/${l.country}.svg`} alt="" width={32} height={24} className="h-6 w-8 shrink-0 rounded-sm object-cover shadow-sm" />
            {/* Each name keeps its own script direction; the row follows the page so all rows line up. */}
            <span lang={l.code} dir={l.dir}>{l.name}</span>
          </button>
        ))}
      </form>
    </section>
  );
}
