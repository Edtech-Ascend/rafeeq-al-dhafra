import { SignUpForm } from "@/components/AuthForms";
import { locale } from "@/lib/server/locale";

export const metadata = { title: "Create account" };

export default async function SignUp({ searchParams }: PageProps<"/signup">) {
  const { t } = await locale();
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") ? sp.next : "/me";
  const preset = sp.as === "local" ? ["family"] : ["visitor"];
  return (
    <section>
      <h1 className="mb-5 text-xl font-bold">{t.auth.signUp}</h1>
      <SignUpForm t={t} next={next} preset={preset} />
    </section>
  );
}
