"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

type Tab = { href: string; icon: IconName; label: string };

export function TabBar({ labels }: { labels: { home: string; map: string; chat: string; bookings: string; me: string } }) {
  const path = usePathname();
  const tabs: Tab[] = [
    { href: "/", icon: "home", label: labels.home },
    { href: "/map", icon: "map", label: labels.map },
    { href: "/chat", icon: "chat", label: labels.chat },
    { href: "/bookings", icon: "bag", label: labels.bookings },
    { href: "/me", icon: "user", label: labels.me },
  ];
  return (
    <nav
      aria-label="Main"
      className="no-print fixed inset-x-0 bottom-0 z-[1000] border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-[480px] grid-cols-5">
        {tabs.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? "text-palm" : "text-ink-2"
                }`}
              >
                <span className={`grid h-8 w-14 place-items-center rounded-full ${active ? "bg-palm/12" : ""}`}>
                  <Icon name={t.icon} size={24} />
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
