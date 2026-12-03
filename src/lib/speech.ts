"use client";

// Voice using only what the phone's browser already has (free, no API key):
// speech-to-text via the Web Speech API, text-to-speech via speechSynthesis.

export const SPEECH_LOCALE: Record<string, string> = {
  ar: "ar-AE", en: "en-US", hi: "hi-IN", ur: "ur-PK", bn: "bn-BD", ml: "ml-IN", ta: "ta-IN", tl: "fil-PH",
  fa: "fa-IR", ru: "ru-RU", zh: "zh-CN", fr: "fr-FR", de: "de-DE", es: "es-ES", tr: "tr-TR",
};

type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

function recognitionClass(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function canListen() {
  return !!recognitionClass();
}

export function canSpeak() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Listen once. Calls onText with the live text, then onDone with the final text (or "" if nothing was heard). */
export function listen(lang: string, onText: (t: string) => void, onDone: (t: string, error?: string) => void) {
  const Rec = recognitionClass();
  if (!Rec) {
    onDone("", "unsupported");
    return () => {};
  }
  const rec = new Rec();
  rec.lang = SPEECH_LOCALE[lang] ?? lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let text = "";
  let error: string | undefined;
  rec.onresult = (e) => {
    text = Array.from(e.results).map((r) => r[0].transcript).join(" ").trim();
    onText(text);
  };
  rec.onerror = (e) => {
    error = e.error;
  };
  rec.onend = () => onDone(text, error);
  rec.start();
  return () => rec.stop();
}

/** Read text aloud in a language, with the best voice the phone has for it. */
export function speak(text: string, lang: string) {
  if (!canSpeak() || !text) return false;
  const locale = SPEECH_LOCALE[lang] ?? lang;
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang === locale) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = locale;
  if (voice) u.voice = voice;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return true;
}
