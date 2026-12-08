import Link from "next/link";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PushButton } from "@/components/PushButton";
import { SignInPrompt } from "@/components/SignInPrompt";
import { currentUser } from "@/lib/server/auth";
import { chatsOf, unreadByChat } from "@/lib/server/data";
import { dialectOf } from "@/lib/dialects";
import { isLang } from "@/lib/i18n/languages";
import { locale } from "@/lib/server/locale";
import { translate } from "@/lib/server/translate";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Chats" };

export default async function Chats() {
  const [{ lang, t }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) {
    return (
      <section>
        <h1 className="mb-4 text-2xl font-bold">{t.chat.title}</h1>
        <SignInPrompt t={t} next="/chat" />
      </section>
    );
  }
  // Show the last message in the reader's language too.
  const chats = await Promise.all(
    chatsOf(user.id).map(async (c) => {
      if (!c.last_text || c.last_sender === user.id || !isLang(c.last_lang)) return c;
      return { ...c, last_text: (await translate(c.last_text, c.last_lang, lang, dialectOf(user.country), { quick: true, keep: false })).text };
    }),
  );
  const unread = unreadByChat(user.id);
  return (
    <section>
      <LiveRefresh />
      <h1 className="mb-4 text-2xl font-bold">{t.chat.title}</h1>
      <PushButton t={t.chat} />
      {chats.length === 0 ? (
        <div className="card space-y-3 p-5 text-center">
          <p className="font-semibold">{t.chat.empty}</p>
          <p className="text-sm text-ink-2">{t.chat.emptyHint}</p>
          <Link href="/map" className="btn-primary w-full">{t.home.findOnMap}</Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {chats.map((c) => (
            <li key={c.id}>
              <Link href={`/chat/${c.id}`} className="card flex min-h-16 items-center gap-3 p-3">
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-xl">{c.place_icon ?? <Icon name="chat" size={22} className="text-palm" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold" dir="auto">{c.other_name}{c.place_name ? ` · ${c.place_name}` : ""}</span>
                  <span className="block truncate text-sm text-ink-2" dir="auto">{c.last_text ?? t.chat.placeholder}</span>
                </span>
                {(unread.get(c.id) ?? 0) > 0 && (
                  <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-danger px-1.5 text-xs font-bold text-white" data-testid="chat-unread">{unread.get(c.id)}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
