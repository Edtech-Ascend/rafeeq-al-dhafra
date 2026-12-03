import Link from "next/link";
import type { Messages } from "@/lib/i18n";

export function SignInPrompt({ t, next }: { t: Messages; next: string }) {
  return (
    <div className="card space-y-3 p-5 text-center">
      <p className="text-ink-2">{t.me.guest}</p>
      <Link href={`/signin?next=${encodeURIComponent(next)}`} className="btn-primary w-full">{t.auth.signIn}</Link>
      <Link href={`/signup?next=${encodeURIComponent(next)}`} className="btn-quiet w-full">{t.auth.signUp}</Link>
    </div>
  );
}
