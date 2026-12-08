"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Link to the language page that comes back to the page you were on. */
export function LanguageLink({ className, children }: { className?: string; children: ReactNode }) {
  const path = usePathname();
  const href = path && path !== "/" && path !== "/language" ? `/language?next=${encodeURIComponent(path)}` : "/language";
  return <Link href={href} className={className}>{children}</Link>;
}
