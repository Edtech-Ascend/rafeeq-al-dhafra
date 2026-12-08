import type { Metadata, Viewport } from "next";
import { Noto_Nastaliq_Urdu, Readex_Pro } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { LanguageLink } from "@/components/LanguageLink";
import { Icon } from "@/components/Icon";
import { DirectionsSheet } from "@/components/DirectionsSheet";
import { GuideMount } from "@/components/GuideMount";
import { NavProgress } from "@/components/NavProgress";
import { RegisterSW } from "@/components/RegisterSW";
import { TabBar } from "@/components/TabBar";
import { APP } from "@/lib/config";
import { langInfo } from "@/lib/i18n/languages";
import Wordmark from "@/components/Wordmark";
import { locale } from "@/lib/server/locale";
import "./globals.css";

const readex = Readex_Pro({
  variable: "--font-readex",
  subsets: ["arabic", "latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

// Urdu is read in Nastaliq script (SIL Open Font License, free for commercial use).
const nastaliq = Noto_Nastaliq_Urdu({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "700"], display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: APP.name, template: `%s · ${APP.short}` },
  description: "Meet the people of Al Dhafra: local guides, family shops and experiences, with live translation.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: APP.short, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#00605f" },
    { media: "(prefers-color-scheme: dark)", color: "#121110" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang, dir, t } = await locale();
  const name = lang === "ar" ? APP.nameAr : APP.name;
  return (
    <html lang={lang} dir={dir} className={`${readex.variable} ${lang === "ur" ? `${nastaliq.variable} lang-ur` : ""} h-full antialiased`}>
      <body className="min-h-dvh">
        <Suspense fallback={null}><NavProgress label={t.app.loading} /></Suspense>
        <header className="no-print sticky top-0 z-[1000] bg-palm text-on-palm shadow-sm">
          <div className="mx-auto flex h-14 max-w-[480px] items-center justify-between gap-4 px-4 md:max-w-2xl lg:h-16 lg:max-w-5xl">
            <Link href="/" aria-label={name} className="shrink-0 hover:opacity-90">
              <Wordmark ar={lang === "ar"} />
            </Link>
            <TabBar labels={t.tabs} top />
            <div className="flex items-center gap-2">
            <Suspense fallback={<span className="inline-grid size-11 shrink-0 place-items-center rounded-full bg-on-palm/15 text-lg font-bold" aria-hidden="true">?</span>}><GuideMount /></Suspense>
            <Link href="/sos" aria-label={t.home.sos} data-guide="sos-btn"
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-danger px-3 text-sm font-bold text-white transition hover:brightness-110">
              <Icon name="sos" size={18} /> SOS
            </Link>
            <LanguageLink data-guide="lang" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-on-palm/15 px-3 text-sm font-semibold transition hover:bg-on-palm/30">
              <Icon name="globe" size={18} />
              <span>{langInfo(lang).name}</span>
            </LanguageLink>
            </div>
          </div>
          <div className="mx-auto max-w-[480px] px-4 pb-3 md:max-w-2xl lg:max-w-5xl">
            <form action="/map" role="search" data-guide="search" className="flex min-h-11 items-center gap-2 rounded-xl bg-surface px-4 text-sm text-ink-2 shadow-sm focus-within:ring-2 focus-within:ring-on-palm/60">
              <Icon name="search" size={18} />
              <input type="search" name="q" enterKeyHint="search" placeholder={t.home.findOnMapHint} aria-label={t.home.findOnMapHint}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-2" dir="auto" />
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-[480px] px-4 pt-4 pb-28 md:max-w-2xl lg:max-w-5xl lg:pt-8 lg:pb-16">{children}</main>
        <TabBar labels={t.tabs} />
        <DirectionsSheet labels={t.map} />
        <RegisterSW />
      </body>
    </html>
  );
}
