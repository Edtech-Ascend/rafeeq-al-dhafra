import "server-only";
import type { Lang } from "@/lib/i18n/languages";
import type { MessageRow } from "./data";
import { translate } from "./translate";

export type ChatMessageView = {
  id: number;
  mine: boolean;
  text: string;
  original: string;
  originalLang: Lang;
  translated: boolean;
  failed: boolean;
  at: string;
};

/** Show a message to one reader: in the reader's language, with the original kept. */
export async function viewMessage(m: MessageRow, readerId: number, readerLang: Lang, dialect = ""): Promise<ChatMessageView> {
  const mine = m.sender_id === readerId;
  const needs = !mine && m.lang !== readerLang;
  const tr = needs ? await translate(m.text, m.lang, readerLang, dialect) : { text: m.text, ok: true };
  return {
    id: m.id,
    mine,
    text: tr.text,
    original: m.text,
    originalLang: m.lang,
    translated: needs && tr.ok,
    failed: needs && !tr.ok,
    at: m.created_at,
  };
}
