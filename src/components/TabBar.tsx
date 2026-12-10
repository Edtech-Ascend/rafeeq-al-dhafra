"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { useUnread } from "./useUnread";

type Tab = { href: string; icon: IconName; label: string };

export function TabBar({ labels, top }: { labels: { home: string; map: string; chat: string; bookings: string; me: string }; top?: boolean }) {
  const path = usePathname();
  const news = useUnread();
  const badge = (href: string) => {
    const unread = href === "/chat" ? news.chat : href === "/" ? news.help : 0;
    return unread > 0 ? (
      <span className="absolute -top-1 end-0 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold leading-none text-white ring-2 ring-surface"
        aria-label={`${unread}`} data-testid={href === "/chat" ? "unread-badge" : "help-badge"}>
        {unread > 99 ? "99+" : unread}
      </span>
    ) : null;
  };
  const tabs: Tab[] = [
    { href: "/", icon: "home", label: labels.home },
    { href: "/map", icon: "mapTile", label: labels.map },
    { href: "/chat", icon: "chat", label: labels.chat },
    { href: "/bookings", icon: "bag", label: labels.bookings },
    { href: "/me", icon: "user", label: labels.me },
  ];
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  // Computers: the same tabs as links in the top bar.
  if (top)
    return (
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} data-guide={`tab-${t.href.slice(1) || "home"}`} aria-current={isActive(t.href) ? "page" : undefined}
            className={`relative inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold ${isActive(t.href) ? "bg-on-palm/20" : "hover:bg-on-palm/10"}`}>
            <Icon name={t.icon} size={18} />
            {badge(t.href)}
            {t.label}
          </Link>
        ))}
      </nav>
    );
  return (
    <nav
      aria-label="Main"
      className="no-print fixed inset-x-0 bottom-0 z-[1000] lg:hidden border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-[480px] grid-cols-5">
        {tabs.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                data-guide={`tab-${t.href.slice(1) || "home"}`}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? "text-palm" : "text-ink-2 hover:text-palm"
                }`}
              >
                <span className={`relative grid h-8 w-14 place-items-center rounded-full ${active ? "bg-palm/12" : ""}`}>
                  <Icon name={t.icon} size={24} />
                  {badge(t.href)}
                </span>
                <span>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
