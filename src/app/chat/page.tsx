import Link from "next/link";
import { LiveRefresh } from "@/components/LiveRefresh";
import { SignInPrompt } from "@/components/SignInPrompt";
import { currentUser } from "@/lib/server/auth";
import { chatsOf } from "@/lib/server/data";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Chats" };

export default async function Chats() {
  const [{ t }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) {
    return (
      <section>
        <h1 className="mb-4 text-2xl font-bold">{t.chat.title}</h1>
        <SignInPrompt t={t} next="/chat" />
      </section>
    );
  }
  const chats = chatsOf(user.id);
  return (
    <section>
      <LiveRefresh />
      <h1 className="mb-4 text-2xl font-bold">{t.chat.title}</h1>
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
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-xl">{c.place_icon ?? "💬"}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold" dir="auto">{c.other_name}{c.place_name ? ` · ${c.place_name}` : ""}</span>
                  <span className="block truncate text-sm text-ink-2" dir="auto">{c.last_text ?? t.chat.placeholder}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
