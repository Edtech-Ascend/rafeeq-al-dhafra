import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChatThread } from "@/components/ChatThread";
import { Icon } from "@/components/Icon";
import { langInfo } from "@/lib/i18n/languages";
import { currentUser } from "@/lib/server/auth";
import { viewMessage } from "@/lib/server/chat-view";
import { dialectOf } from "@/lib/dialects";
import { chatFor, markRead, messagesOf } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";
import { blockUser } from "@/app/actions";
import { ReportForm } from "@/components/ReportForm";
import { iBlocked, isBlocked } from "@/lib/server/trust";

export const metadata = { title: "Chat" };

export default async function ChatPage({ params }: PageProps<"/chat/[id]">) {
  const id = Number((await params).id);
  const user = await currentUser();
  if (!user) redirect(`/signin?next=/chat/${id}`);
  const chat = chatFor(user.id, id);
  if (!chat) notFound();
  const { lang, t } = await locale();
  const blocked = isBlocked(user.id, chat.other.id);
  const mine = iBlocked(user.id, chat.other.id);
  markRead(chat.id, user.id);
  const initial = await Promise.all(messagesOf(chat.id).map((m) => viewMessage(m, user.id, lang, dialectOf(user.country))));
  return (
    <section>
      <header className="mb-4 flex items-center gap-3">
        <Link href="/chat" className="grid size-11 place-items-center rounded-full border border-line hover:bg-surface-2" aria-label={t.app.back}>
          <Icon name="back" size={20} flip />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold" dir="auto">{chat.other.name}</h1>
          <p className="truncate text-sm text-ink-2" dir="auto">
            {chat.place_name ? `${chat.place_icon} ${chat.place_name} · ` : ""}{langInfo(chat.other.lang).name}
          </p>
        </div>
      </header>
      <p className="mb-3 rounded-xl bg-dune/10 px-3 py-2 text-sm font-semibold text-dune"><Icon name="alert" size={18} className="inline-block shrink-0 align-[-4px]" /> {t.trust.moneyNotice}</p>
      {blocked ? (
        <p className="card p-4 text-center text-ink-2">{mine ? t.trust.youBlocked : t.trust.cannotSend}</p>
      ) : (
        <ChatThread chatId={chat.id} initial={initial} t={t} lang={lang} />
      )}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <form action={blockUser}>
          <input type="hidden" name="otherId" value={chat.other.id} />
          <input type="hidden" name="on" value={mine ? "0" : "1"} />
          <input type="hidden" name="next" value={`/chat/${chat.id}`} />
          <button type="submit" className="btn-quiet min-h-10 px-3 text-sm"><Icon name="ban" size={18} className="inline-block shrink-0 align-[-4px]" /> {mine ? t.trust.unblock : t.trust.block}</button>
        </form>
        <ReportForm t={t} kinds={["chat", "noshow_provider", "fake", "other"]} next={`/chat/${chat.id}`} targetId={chat.other.id} chatId={chat.id} />
      </div>
    </section>
  );
}
