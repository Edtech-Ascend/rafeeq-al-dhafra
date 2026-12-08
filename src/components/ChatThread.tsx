"use client";

import { useEffect, useRef, useState } from "react";
import { fmt, type Messages } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/i18n/languages";
import type { ChatMessageView } from "@/lib/server/chat-view";
import { riskyMessage } from "@/lib/trust";
import { Icon } from "./Icon";
import { MicButton, SpeakButton } from "./VoiceButtons";

const langName = (code: string) => LANGUAGES.find((l) => l.code === code)?.name ?? code;

function Bubble({ m, t, lang }: { m: ChatMessageView; t: Messages; lang: string }) {
  const [showOriginal, setShowOriginal] = useState(false);
  return (
    <li className={`flex ${m.mine ? "justify-end" : "justify-start"}`} data-testid="message">
      <div className={`max-w-[85%] rounded-2xl px-4 py-2 ${m.mine ? "rounded-ee-sm bg-palm text-on-palm" : "rounded-es-sm border border-line bg-surface"}`}>
        <p dir="auto" className="whitespace-pre-wrap break-words">
          {m.text}
          {!m.mine && <SpeakButton text={m.text} lang={m.failed ? m.originalLang : lang} label={t.voice.listen} className="ms-1 align-middle" />}
        </p>
        {m.translated && (
          <div className="mt-1 text-xs opacity-80">
            <button type="button" onClick={() => setShowOriginal((v) => !v)} aria-expanded={showOriginal} className="min-h-6 underline">
              {fmt(t.chat.translated, { lang: langName(m.originalLang) })} · {t.chat.original}
            </button>
            {showOriginal && <p dir="auto" lang={m.originalLang} className="mt-1 whitespace-pre-wrap" data-testid="original">{m.original}</p>}
          </div>
        )}
        {m.failed && <p className="mt-1 text-xs opacity-80">{t.chat.noTranslation}</p>}
        {!m.mine && (riskyMessage(m.text) || riskyMessage(m.original ?? "")) && (
          <p role="alert" className="mt-1 rounded-lg bg-danger/10 px-2 py-1 text-xs font-semibold text-danger"><Icon name="alert" size={14} className="inline-block shrink-0 align-[-2px]" /> {t.trust.riskyWarning}</p>
        )}
      </div>
    </li>
  );
}

export function ChatThread({ chatId, initial, t, lang }: { chatId: number; initial: ChatMessageView[]; t: Messages; lang: string }) {
  const [msgs, setMsgs] = useState<ChatMessageView[]>(initial);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const lastId = useRef(initial.at(-1)?.id ?? 0);

  const add = (m: ChatMessageView) =>
    setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m].sort((a, b) => a.id - b.id)));

  useEffect(() => {
    const es = new EventSource(`/api/chat/${chatId}/stream?after=${lastId.current}`);
    es.addEventListener("message", (e) => {
      const m = JSON.parse((e as MessageEvent).data) as ChatMessageView;
      lastId.current = Math.max(lastId.current, m.id);
      add(m);
    });
    return () => es.close();
  }, [chatId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(false);
    try {
      const res = await fetch(`/api/chat/${chatId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      if (!res.ok) throw new Error(String(res.status));
      add((await res.json()) as ChatMessageView);
      setText("");
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col">
      {msgs.length === 0 ? (
        <p className="card p-5 text-center text-ink-2">{t.chat.placeholder}</p>
      ) : (
        <ul className="space-y-2" aria-live="polite">{msgs.map((m) => <Bubble key={m.id} m={m} t={t} lang={lang} />)}</ul>
      )}
      <div ref={end} />
      <form onSubmit={send} className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] mt-4 flex gap-2 border-t border-line bg-bg py-3">
        <label htmlFor="msg" className="sr-only">{t.chat.placeholder}</label>
        <input id="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} autoComplete="off"
          placeholder={t.chat.placeholder} dir="auto" className="field flex-1" />
        <MicButton lang={lang} onText={setText} onFinal={(v) => v && setText(v)} label={t.voice.speak} stopLabel={t.voice.stop} />
        <button type="submit" disabled={sending || !text.trim()} className="btn-primary size-12 shrink-0 px-0" aria-label={t.chat.send}>
          <Icon name="send" size={20} flip />
        </button>
      </form>
      {error && <p role="alert" className="text-sm font-semibold text-danger">{t.app.error} {t.app.errorHelp}</p>}
    </div>
  );
}
