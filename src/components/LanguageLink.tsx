"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Link to the language page that comes back to the page you were on. */
export function LanguageLink({ className, children, ...rest }: { className?: string; children: ReactNode; "data-guide"?: string }) {
  const path = usePathname();
  const href = path && path !== "/" && path !== "/language" ? `/language?next=${encodeURIComponent(path)}` : "/language";
  return <Link href={href} className={className} {...rest}>{children}</Link>;
}
