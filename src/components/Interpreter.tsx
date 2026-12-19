"use client";

import { useState, useTransition } from "react";
import { translateSpoken } from "@/app/actions";
import type { Messages } from "@/lib/i18n";
import { LANGUAGES } from "@/lib/i18n/languages";
import { speak } from "@/lib/speech";
import { MicButton, SpeakButton } from "./VoiceButtons";
import { Icon } from "./Icon";

type Side = { lang: string; heard: string; said: string };

/** Phone between two people: each side speaks its own language and hears/reads the other. */
export function Interpreter({ t, myLang }: { t: Messages; myLang: string }) {
  const [me, setMe] = useState<Side>({ lang: myLang, heard: "", said: "" });
  const [them, setThem] = useState<Side>({ lang: myLang === "ar" ? "en" : "ar", heard: "", said: "" });
  const [typed, setTyped] = useState("");
  const [, start] = useTransition();

  // Someone on `from` side said `text`: show it to the other side in their language.
  // Owner (19 Dec): read it aloud by itself only when it was spoken into the mic; typed text stays
  // silent until the speaker button is tapped (10 Dec rule: the app never speaks out of nowhere).
  function relay(text: string, fromMe: boolean, spoken = false) {
    if (!text.trim()) return;
    const src = fromMe ? me : them;
    const dst = fromMe ? them : me;
    start(async () => {
      const r = await translateSpoken(text, src.lang, dst.lang);
      const out = r?.text ?? text;
      (fromMe ? setThem : setMe)((s) => ({ ...s, said: out }));
      if (spoken && r?.ok) speak(out, dst.lang);
    });
  }

  const picker = (side: Side, set: (f: (s: Side) => Side) => void, id: string) => (
    <select id={id} value={side.lang} onChange={(e) => set((s) => ({ ...s, lang: e.target.value }))} className="field max-w-40 py-1 text-sm">
      {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
    </select>
  );

  const panel = (side: Side, set: (f: (s: Side) => Side) => void, fromMe: boolean, flipped: boolean) => (
    <div className={`card flex min-h-56 flex-col gap-3 p-4 ${flipped ? "rotate-180" : ""}`} data-testid={fromMe ? "side-me" : "side-them"} data-guide={fromMe ? "talk-me" : "talk-them"}>
      <div className="flex items-center justify-between gap-2">
        {picker(side, set, fromMe ? "lang-me" : "lang-them")}
        <MicButton lang={side.lang} label={t.voice.speak} stopLabel={t.voice.stop} className="size-16! text-3xl"
          onText={(v) => set((s) => ({ ...s, heard: v }))}
          onFinal={(v) => relay(v, fromMe, true)} />
      </div>
      {side.said ? (
        <div className="flex flex-1 items-start gap-2">
          <p className="flex-1 text-2xl font-bold leading-snug" dir="auto" lang={side.lang} data-testid="said">{side.said}</p>
          <SpeakButton text={side.said} lang={side.lang} label={t.voice.listen} className="size-10 shrink-0" />
        </div>
      ) : (
        <p className="flex-1 text-ink-2">{t.voice.tapToTalk}</p>
      )}
      {side.heard && <p className="text-sm text-ink-2" dir="auto"><Icon name="mic" size={18} className="inline-block shrink-0 align-[-4px]" /> {side.heard}</p>}
    </div>
  );

  return (
    <div className="space-y-3">
      {panel(them, setThem, false, true)}
      {panel(me, setMe, true, false)}
      <form className="flex gap-2" data-guide="talk-type" onSubmit={(e) => { e.preventDefault(); setMe((s) => ({ ...s, heard: typed })); relay(typed, true); setTyped(""); }}>
        <label htmlFor="talk-type" className="sr-only">{t.voice.type}</label>
        <input id="talk-type" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t.voice.type} dir="auto" className="field flex-1" maxLength={500} />
        <button type="submit" disabled={!typed.trim()} className="btn-primary px-4">{t.voice.translateBtn}</button>
      </form>
    </div>
  );
}
