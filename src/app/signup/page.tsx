import { AccountTypeChoice, SignUpForm } from "@/components/AuthForms";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/auth";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Create account" };

export default async function SignUp({ searchParams }: PageProps<"/signup">) {
  const { t } = await locale();
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/me";
  if (await currentUser()) redirect(next);
  const kind = sp.as === "local" || sp.as === "visitor" ? sp.as : null;
  return (
    <section>
      <h1 className="mb-5 text-xl font-bold">{t.auth.signUp}</h1>
      {kind ? <SignUpForm t={t} next={next} kind={kind} /> : <AccountTypeChoice t={t} next={next} />}
    </section>
  );
}
