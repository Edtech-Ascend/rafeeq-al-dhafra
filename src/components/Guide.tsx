"use client";

import "driver.js/dist/driver.css";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { HOME_TOUR, PAGE_TIPS, TOPICS, searchTopics, type GuideStep, type GuideText } from "@/lib/guide";

const WELCOME_KEY = "rafeeq-guide-welcome";
const TIP_KEY = (page: string) => `rafeeq-guide-tip:${page}`;

type Tour = { page: string; steps: GuideStep[] };

const here = () => window.location.pathname + window.location.search;
const fmtStep = (tpl: string, n: number, total: number) => tpl.replace("{n}", String(n)).replace("{total}", String(total));

/** The visible element marked data-guide="name" (the top bar and the bottom bar both have tabs). */
function target(name: string): Element | undefined {
  return [...document.querySelectorAll(`[data-guide="${name}"]`)].find((el) => el.getClientRects().length > 0);
}

function remember(key: string) {
  try { localStorage.setItem(key, "1"); } catch {}
}
function seen(key: string) {
  try { return localStorage.getItem(key) === "1"; } catch { return true; }
}

/**
 * The "?" button in the top bar, the help sheet with "how do I…" search,
 * the welcome cards on first visit, and the one-time tip on main pages.
 */
export function Guide({ text, english }: { text: GuideText; english: GuideText }) {
  const path = usePathname();
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const welcomeRef = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  // The sheet's contents exist only while it is open, so hidden help text never mixes with the page's own.
  const [sheetOpen, setSheetOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const openWelcome = () => { setCard(0); setWelcomeOpen(true); welcomeRef.current?.showModal(); };
  const [open, setOpen] = useState<string | null>(null);
  const [card, setCard] = useState(0);
  const [tip, setTip] = useState<string | null>(null);
  const [tour, setTour] = useState<Tour | null>(null);
  const found = useMemo(() => searchTopics(q, text, english), [q, text, english]);

  // First visit: welcome cards on the home page; on other main pages a small tip, once each.
  useEffect(() => {
    // Automated browsers (tests, video recording) skip the first-visit cards unless a test asks for them.
    if (navigator.webdriver && !seen("rafeeq-guide-test")) return;
    if (path === "/" && !seen(WELCOME_KEY)) {
      const id = setTimeout(openWelcome, 0);
      return () => clearTimeout(id);
    }
    // A short wait so the tip comes after the page, not with it.
    const id = setTimeout(() => setTip(PAGE_TIPS[path] && !seen(TIP_KEY(path)) ? PAGE_TIPS[path] : null), 800);
    return () => clearTimeout(id);
  }, [path]);

  // Run a tour once its page is open and its first element is there.
  useEffect(() => {
    if (!tour) return;
    if (here() !== tour.page && path !== tour.page) {
      router.push(tour.page);
      return;
    }
    let stop = false;
    const first = tour.steps.find((st) => st.at)?.at;
    const started = Date.now();
    const go = async () => {
      if (stop) return;
      if (first && !target(first) && Date.now() - started < 5000) return void setTimeout(go, 150);
      const { driver } = await import("driver.js");
      const steps = tour.steps
        .filter((st) => !st.at || target(st.at))
        .map((st) => ({ element: st.at ? target(st.at) : undefined, popover: { description: text[st.key] } }));
      setTour(null);
      if (stop || steps.length === 0) return;
      driver({
        steps,
        showProgress: steps.length > 1,
        progressText: text.step.replace("{n}", "{{current}}").replace("{total}", "{{total}}"),
        nextBtnText: text.next,
        prevBtnText: text.prev,
        doneBtnText: text.done,
        popoverClass: "guide-pop",
        stagePadding: 6,
        stageRadius: 14,
      }).drive();
    };
    go();
    return () => { stop = true; };
  }, [tour, path, router, text]);

  const show = (t: Tour) => {
    sheet.current?.close();
    welcomeRef.current?.close();
    setTip(null);
    setTour(t);
  };
  const closeWelcome = () => { remember(WELCOME_KEY); welcomeRef.current?.close(); };
  const closeTip = () => { remember(TIP_KEY(path)); setTip(null); };
  const welcome = [1, 2, 3];

  return (
    <>
      <button type="button" data-guide="guide" aria-label={text.open} title={text.open} onClick={() => { setQ(""); setSheetOpen(true); sheet.current?.showModal(); }}
        className="inline-grid size-11 shrink-0 place-items-center rounded-full bg-on-palm/15 text-lg font-bold transition hover:bg-on-palm/30">
        ?
      </button>

      <dialog ref={sheet} aria-labelledby="guide-title" onClose={() => setSheetOpen(false)} onClick={(e) => e.target === sheet.current && sheet.current?.close()}
        className="guide-sheet m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-[24px] bg-surface p-0 text-ink backdrop:bg-black/40 sm:m-auto sm:max-w-lg sm:rounded-[24px]">
        {sheetOpen && (<>
        <div className="sticky top-0 z-10 space-y-3 border-b border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="guide-title" className="text-xl font-bold">{text.title}</h2>
            <button type="button" onClick={() => sheet.current?.close()} className="min-h-11 rounded-full px-3 text-sm font-semibold text-ink-2 hover:bg-surface-2">{text.close}</button>
          </div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={text.search} aria-label={text.search}
            className="field" dir="auto" enterKeyHint="search" data-testid="guide-search" />
        </div>
        <div className="space-y-2 p-4">
          {found.length === 0 && <p className="text-ink-2" role="status">{text.noMatch}</p>}
          <ul className="space-y-2" data-testid="guide-topics">
            {found.map((t) => (
              <li key={t.id} className="rounded-2xl border border-line">
                <button type="button" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}
                  className="flex min-h-12 w-full items-center justify-between gap-2 px-4 py-2 text-start font-semibold">
                  {text[`${t.id}_t`]}
                  <span aria-hidden="true" className="text-ink-2">{open === t.id ? "−" : "+"}</span>
                </button>
                {open === t.id && (
                  <div className="space-y-3 px-4 pb-4">
                    <ol className="list-decimal space-y-1 ps-5 text-ink-2">
                      {t.steps.map((st) => <li key={st.key}>{text[st.key]}</li>)}
                    </ol>
                    <button type="button" className="btn-primary w-full" onClick={() => show({ page: t.page, steps: t.steps })}>{text.showMe}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 pt-2">
            <Link href="/help?kind=other" onClick={() => sheet.current?.close()} className="btn-accent w-full">{text.askTeam}</Link>
            <button type="button" className="min-h-11 text-sm font-semibold text-palm underline"
              onClick={() => { sheet.current?.close(); if (path !== "/") router.push("/"); openWelcome(); }}>
              {text.replay}
            </button>
          </div>
        </div>
        </>)}
      </dialog>

      <dialog ref={welcomeRef} aria-labelledby="welcome-title" onCancel={closeWelcome} onClose={() => setWelcomeOpen(false)}
        className="m-auto w-[min(92vw,420px)] rounded-[24px] bg-surface p-0 text-ink backdrop:bg-black/50" data-testid="guide-welcome">
        {welcomeOpen && <div className="space-y-4 p-6">
          <p className="text-sm font-semibold text-ink-2">{fmtStep(text.step, card + 1, welcome.length)}</p>
          <h2 id="welcome-title" className="text-2xl font-bold">{text[`w${card + 1}_t`]}</h2>
          <p className="text-lg text-ink-2">{text[`w${card + 1}_d`]}</p>
          <div className="flex gap-1.5" aria-hidden="true">
            {welcome.map((n, i) => <span key={n} className={`h-1.5 flex-1 rounded-full ${i <= card ? "bg-palm" : "bg-line"}`} />)}
          </div>
          {card < welcome.length - 1 ? (
            <div className="flex gap-2">
              <button type="button" className="min-h-12 flex-1 rounded-full font-semibold text-ink-2 hover:bg-surface-2" onClick={closeWelcome}>{text.skip}</button>
              <button type="button" className="btn-primary flex-1" onClick={() => setCard(card + 1)}>{text.next}</button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button type="button" className="btn-primary w-full" onClick={() => { remember(WELCOME_KEY); show({ page: "/", steps: HOME_TOUR }); }}>{text.tour}</button>
              <button type="button" className="min-h-12 rounded-full font-semibold text-ink-2 hover:bg-surface-2" onClick={closeWelcome}>{text.start}</button>
            </div>
          )}
        </div>}
      </dialog>

      {tip && (
        <div role="status" data-testid="guide-tip"
          className="fixed inset-x-3 bottom-20 z-[1001] mx-auto flex max-w-[456px] items-center gap-2 rounded-2xl bg-dune p-3 text-sm text-on-dune shadow-lg lg:bottom-6">
          <span className="flex-1">{text.firstTime}</span>
          <button type="button" className="min-h-10 rounded-full bg-on-dune px-3 font-bold text-dune"
            onClick={() => { remember(TIP_KEY(path)); const t = TOPICS.find((x) => x.id === tip)!; show({ page: here(), steps: t.steps }); }}>
            {text.showMe}
          </button>
          <button type="button" aria-label={text.close} className="grid size-10 place-items-center rounded-full hover:bg-on-dune/15" onClick={closeTip}>✕</button>
        </div>
      )}
    </>
  );
}
