import { Guide } from "./Guide";
import { getMessages } from "@/lib/i18n";
import { locale } from "@/lib/server/locale";
import { fillMissing } from "@/lib/server/translate";

/** Guide texts in the visitor's language: written for Arabic and English, the free translator (cached) for the rest. */
export async function GuideMount() {
  const { lang, t } = await locale();
  const en = getMessages("en").guide;
  const text = await fillMissing(t.guide, en, lang);
  return <Guide text={text} english={en} />;
}
