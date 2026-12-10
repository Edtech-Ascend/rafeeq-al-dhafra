"use client";

import { useState } from "react";

type L = Record<"fbFormTitle" | "fbName" | "fbWho" | "fbAbout" | "fbMore" | "fbAboutPh" | "fbTried" | "fbTriedHint" | "fbStars" | "fbText" | "fbTextPh" | "fbMedia" | "fbMediaHint" | "fbAgree" | "fbSend", string>;

/** Tester feedback. A plain multipart post to /api/feedback, so it works on any phone; big videos just take a moment. */
export function FeedbackForm({ l, who, links, tried }: { l: L; who: [string, string][]; links: [string, string][]; tried: [string, string][] }) {
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState("");
  return (
    <form action="/api/feedback" method="post" encType="multipart/form-data" onSubmit={() => setSending(true)}
      className="card space-y-4 p-5" data-testid="feedback-form">
      <h3 className="text-lg font-bold">{l.fbFormTitle}</h3>
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">{l.fbName}</span>
          <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" dir="auto" /></label>
        <label className="block"><span className="label">{l.fbWho}</span>
          <select name="who" required defaultValue="" className="field">
            <option value="" disabled>…</option>
            {who.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select></label>
      </div>
      <label className="block"><span className="label">{l.fbAbout}</span>
        <select name="link" required defaultValue="" className="field">
          <option value="" disabled>…</option>
          {links.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select></label>
      <label className="block"><span className="label">{l.fbMore}</span>
        <textarea name="about" rows={2} maxLength={300} placeholder={l.fbAboutPh} className="field py-3" dir="auto" /></label>
      <fieldset>
        <legend className="label">{l.fbTried}</legend>
        <p className="mb-2 text-xs text-ink-2">{l.fbTriedHint}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tried.map(([v, t]) => (
            <label key={v} className="slot-chip flex-row items-center justify-start gap-2 py-2 font-medium">
              <input type="checkbox" name="tried" value={v} className="size-4 shrink-0 accent-palm" />
              <span>{t}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">{l.fbStars}</legend>
        <div className="flex gap-2" dir="ltr">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="slot-chip flex-1 items-center text-lg">
              <input type="radio" name="stars" value={n} required className="sr-only" />
              <span aria-hidden="true" className="text-dune">★</span><span className="text-sm">{n}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block"><span className="label">{l.fbText}</span>
        <textarea name="text" required minLength={10} maxLength={3000} rows={5} placeholder={l.fbTextPh} className="field py-3" dir="auto" /></label>
      {/* The browser's own file button speaks the phone's language, not the page's, so it is hidden behind ours. */}
      <label className="block cursor-pointer">
        <span className="flex min-h-14 items-center justify-center rounded-xl border border-dashed border-line bg-surface-2 px-4 text-center font-semibold has-focus-visible:ring-2 has-focus-visible:ring-palm/40">
          <input type="file" name="media" accept="image/*,video/mp4,video/quicktime,video/webm" className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
          {file ? <span dir="auto" className="truncate">{file}</span> : l.fbMedia}
        </span>
        <span className="mt-1 block text-xs text-ink-2">{l.fbMediaHint}</span></label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="agree" value="1" required className="mt-1 size-5 shrink-0 accent-palm" />
        <span>{l.fbAgree}</span>
      </label>
      <button type="submit" disabled={sending} className="btn-primary w-full sm:w-auto" data-testid="feedback-send">
        {sending ? "…" : l.fbSend}
      </button>
    </form>
  );
}
