import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChatThread } from "@/components/ChatThread";
import { Icon } from "@/components/Icon";
import { langInfo } from "@/lib/i18n/languages";
import { currentUser } from "@/lib/server/auth";
import { viewMessage } from "@/lib/server/chat-view";
import { chatFor, messagesOf } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Chat" };

export default async function ChatPage({ params }: PageProps<"/chat/[id]">) {
  const id = Number((await params).id);
  const user = await currentUser();
  if (!user) redirect(`/signin?next=/chat/${id}`);
  const chat = chatFor(user.id, id);
  if (!chat) notFound();
  const { lang, t } = await locale();
  const initial = await Promise.all(messagesOf(chat.id).map((m) => viewMessage(m, user.id, lang)));
  return (
    <section>
      <header className="mb-4 flex items-center gap-3">
        <Link href="/chat" className="grid size-11 place-items-center rounded-full border border-line" aria-label={t.app.back}>
          <Icon name="back" size={20} flip />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold" dir="auto">{chat.other.name}</h1>
          <p className="truncate text-sm text-ink-2" dir="auto">
            {chat.place_name ? `${chat.place_icon} ${chat.place_name} · ` : ""}{langInfo(chat.other.lang).name}
          </p>
        </div>
      </header>
      <ChatThread chatId={chat.id} initial={initial} t={t} lang={lang} />
    </section>
  );
}
