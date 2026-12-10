import { SignInForm } from "@/components/AuthForms";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/auth";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: PageProps<"/signin">) {
  const { t } = await locale();
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/";
  if (await currentUser()) redirect(next);
  return (
    <section>
      <h1 className="mb-1 text-2xl font-bold">{t.auth.signIn}</h1>
      <p className="mb-5 text-ink-2">{t.app.signInToContinue}</p>
      <SignInForm t={t} next={next} />
    </section>
  );
}
