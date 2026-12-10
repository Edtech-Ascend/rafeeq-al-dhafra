import Link from "next/link";
import { signOut } from "@/app/actions";
import { Icon } from "@/components/Icon";
import { AddProductForm, ChangeLocationForm, CreateShopForm } from "@/components/ShopForms";
import { SignInPrompt } from "@/components/SignInPrompt";
import { fmt } from "@/lib/i18n";
import { langInfo } from "@/lib/i18n/languages";
import { currentUser } from "@/lib/server/auth";
import { placesOwnedBy, productsOf, publicUser } from "@/lib/server/data";
import { userStats } from "@/lib/server/reviews";
import { Avatar } from "@/components/Avatar";
import { ProfileForm } from "@/components/ProfileForm";
import { VerifyCard } from "@/components/VerifyCard";
import { LiveRefresh } from "@/components/LiveRefresh";
import { isHelper } from "@/lib/server/help";
import { isAdmin } from "@/lib/server/admin";
import { uaepassConfig } from "@/lib/server/uaepass";
import { whatsappEnabled } from "@/lib/server/whatsapp";
import { RatingBadge } from "@/components/Stars";
import { locale } from "@/lib/server/locale";
import { setVerifiedOnly } from "@/app/actions";
import { TrustBadge } from "@/components/TrustBadge";
import { trustOf } from "@/lib/server/trust";
import { db } from "@/lib/server/db";

export const metadata = { title: "My account" };

const SELLER_ROLES = ["family", "kitchen", "craft", "host", "rental"];

export default async function Me({ searchParams }: PageProps<"/me">) {
  const verifyResult = (await searchParams).verify;
  const [{ lang, t }, user] = await Promise.all([locale(), currentUser()]);
  if (!user) {
    return (
      <section>
        <h1 className="mb-4 text-2xl font-bold">{t.me.title}</h1>
        <SignInPrompt t={t} next="/me" />
      </section>
    );
  }
  const places = placesOwnedBy(user.id);
  const profile = publicUser(user.id);
  const seller = user.roles.some((r) => SELLER_ROLES.includes(r));
  const trust = trustOf(user.id);
  const admin = isAdmin(user);
  const local = user.roles.some((r) => r !== "visitor");
  const verifiedOnly = !!(db().prepare("SELECT verified_only FROM users WHERE id = ?").get(user.id) as { verified_only: number } | undefined)?.verified_only;
  return (
    <section className="space-y-5">
      <LiveRefresh />
      <div className="card p-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} photo={profile?.photo} id={user.id} size={56} />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold" dir="auto">{user.name}</h1>
            <p className="text-ink-2" dir="ltr">{user.phone}</p>
          </div>
        </div>
        <p className="mt-2 flex flex-wrap gap-2 text-xs font-bold" data-testid="account-type">
          <span className="rounded-full bg-ink/10 px-2 py-0.5">{admin ? t.me.typeAdmin : local ? t.me.typeLocal : t.me.typeVisitor}</span>
          <span className={`rounded-full px-2 py-0.5 ${trust.level === "new" ? "bg-dune/15 text-dune" : "bg-palm/15 text-palm"}`}>
            {trust.level === "new" ? t.me.notVerified : `✓ ${t.trust[`level_${trust.level}`]}`}
          </span>
        </p>
        <TrustBadge t={t} info={trust} hideLevel />
        {trust.frozen && <p role="alert" className="mt-2 rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{t.trust.frozen}</p>}
        <div className="mt-2"><RatingBadge stats={userStats(user.id)} newLabel={t.rating.new} topLabel={t.rating.top} /></div>
        <Link href={`/u/${user.id}`} className="mt-2 inline-block text-sm font-semibold text-palm underline">{t.profile.title}</Link>
        {admin && <Link href="/admin" className="btn-accent mt-3 w-full">{t.admin.open}</Link>}
        <h2 className="mt-3 text-sm font-semibold">{t.me.roles}</h2>
        <ul className="mt-1 flex flex-wrap gap-2">{user.roles.map((r) => <li key={r} className="chip text-sm">{t.roles[r]}</li>)}</ul>
        {!user.approved && <p className="mt-3 rounded-xl bg-dune/15 px-3 py-2 text-sm font-semibold text-dune">{t.me.pending}</p>}
        <Link href="/language" className="btn-quiet mt-4 w-full"><Icon name="globe" size={18} /> {t.me.language}: {langInfo(lang).name}</Link>
      </div>

      {profile && (isHelper(user.roles) || whatsappEnabled()) && (
        <VerifyCard t={t} idVerified={!!profile.id_verified} phoneVerified={profile.phone_verified}
          showId={isHelper(user.roles) && uaepassConfig().enabled} showPhone={whatsappEnabled()}
          result={typeof verifyResult === "string" && /^(ok|basic|failed|cancelled|used|off)$/.test(verifyResult) ? verifyResult : null} />
      )}
      {profile && <ProfileForm t={t} bio={profile.bio} photo={profile.photo} name={user.name} id={user.id} country={user.country} />}

      {(seller || places.length > 0) && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold">{t.me.myPlaces}</h2>
          {places.map((p) => (
            <div key={p.id} className="card p-4">
              <Link href={`/places/${p.id}`} className="text-lg font-bold hover:text-palm" dir="auto">{p.icon} {p.name}</Link>
              <ul className="mt-2 text-sm">
                {productsOf(p.id).map((x) => (
                  <li key={x.id} className="flex justify-between border-b border-line py-1 last:border-0">
                    <span dir="auto">{x.name}</span><span>{fmt(t.app.aed, { amount: x.price_aed })}</span>
                  </li>
                ))}
              </ul>
              <AddProductForm t={t} placeId={p.id} />
              <ChangeLocationForm t={t} placeId={p.id} current={{ lat: p.lat, lng: p.lng }} />
              <Link href={`/places/${p.id}/qr`} className="btn-accent mt-3 w-full"><Icon name="qr" size={18} /> {t.place.qr}</Link>
            </div>
          ))}
          {places.length === 0 && <CreateShopForm t={t} />}
          {places.length > 0 && (
            <form action={setVerifiedOnly} className="card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-bold">{t.trust.verifiedOnly}</p>
                <p className="text-sm text-ink-2">{t.trust.verifiedOnlyHint}</p>
              </div>
              <input type="hidden" name="on" value={verifiedOnly ? "0" : "1"} />
              <button type="submit" aria-pressed={verifiedOnly} className={`${verifiedOnly ? "btn-primary" : "btn-quiet"} min-h-10 shrink-0 px-4 text-sm`}>
                {verifiedOnly ? t.trust.on : t.trust.off}
              </button>
            </form>
          )}
        </div>
      )}

      <form action={signOut}>
        <button type="submit" className="btn-quiet w-full">{t.auth.signOut}</button>
      </form>
    </section>
  );
}
