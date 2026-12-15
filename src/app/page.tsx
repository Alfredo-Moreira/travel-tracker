import Link from "next/link";
import { redirect } from "next/navigation";
import { demoLoginEnabled } from "@/auth";
import { signInDemo, signInWithGoogle } from "@/app/actions";
import { Wordmark } from "@/components/brand";
import { FilmIcon, GlobeIcon, PlaneIcon } from "@/components/icons";
import { HeroGlobe } from "@/components/landing/hero-globe";
import { StatsTicker, type TickerItem } from "@/components/landing/stats-ticker";
import { TransportParade } from "@/components/landing/transport-parade";
import { getCurrentUser } from "@/lib/dal";
import { MODE_META } from "@/lib/geo";
import { store } from "@/lib/store";
import type { SiteTotals } from "@/lib/types";

export default async function Landing() {
  const user = await getCurrentUser();
  if (user) redirect("/app");
  const totals = await store().getTotals().catch(() => null);

  return (
    <main className="starfield relative mx-auto flex min-h-dvh max-w-md flex-col px-5 safe-top safe-bottom">
      <header className="flex items-center justify-between py-4">
        <Wordmark />
        <form action={signInWithGoogle}>
          <input type="hidden" name="callbackUrl" value="/app" />
          <button className="text-sm font-semibold text-fog">Sign in</button>
        </form>
      </header>

      <section className="mt-2 text-center">
        <p className="text-xs font-semibold tracking-[0.3em] text-amber">YOUR YEAR IN TRAVEL</p>
        <h1 className="mt-2 font-display text-[2.15rem] leading-[1.05] font-bold text-white">
          Every trip.
          <br />
          One cinematic globe.
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-mist">
          Add where you went and how you got there. Get a Google-Earth-style video of your year, ready for Reels and TikTok.
        </p>
      </section>

      <div className="mt-6">
        <HeroGlobe />
      </div>

      <div className="mt-6 space-y-3">
        <form action={signInWithGoogle}>
          <input type="hidden" name="callbackUrl" value="/app" />
          <button className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white font-semibold text-[#1f1f1f] active:scale-[0.99]">
            <GoogleG />
            Continue with Google
          </button>
        </form>
        {demoLoginEnabled && (
          <form action={signInDemo}>
            <button className="h-12 w-full rounded-2xl border border-line text-sm text-fog">Try the local demo account</button>
          </form>
        )}
      </div>

      <section className="mt-8 overflow-hidden rounded-[var(--radius-card)] border border-line">
        <TransportParade />
        <p className="bg-ink px-4 py-3 text-center text-sm text-fog">
          Plane, car, train or boat — every leg gets its own ride on the globe.
        </p>
      </section>

      {totals && totals.travelers > 0 && (
        <div className="mt-6">
          <StatsTicker items={tickerItems(totals)} />
        </div>
      )}

      <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-[12px] text-fog">
        <li className="rounded-2xl bg-ink p-3">
          <GlobeIcon className="mx-auto mb-1 text-cyan" />
          Set home once
        </li>
        <li className="rounded-2xl bg-ink p-3">
          <PlaneIcon className="mx-auto mb-1 text-amber" />
          Add each stop
        </li>
        <li className="rounded-2xl bg-ink p-3">
          <FilmIcon className="mx-auto mb-1 text-coral" />
          Export the video
        </li>
      </ol>

      <footer className="mt-8 mb-2 space-y-2 text-center text-[11px] text-mist">
        <p>Free. Your trips are private to you.</p>
        <p>
          Made by one person ·{" "}
          <Link href="/support-the-engineer" className="font-semibold text-fog underline underline-offset-4">
            Support the engineer
          </Link>
        </p>
      </footer>
    </main>
  );
}

const fmt = (n: number) =>
  new Intl.NumberFormat("en-US", { notation: n >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(Math.round(n));
const mi = (km: number) => km * 0.621371;
const plural = (n: number, one: string, many: string) => (Math.round(n) === 1 ? one : many);

/** Everything worth bragging about, skipping zeros. */
function tickerItems(t: SiteTotals): TickerItem[] {
  const items: TickerItem[] = [
    { value: fmt(mi(t.km)), label: "miles traveled", sub: `${fmt(t.km)} km`, icon: "globe", color: "#59ebff" },
    { value: fmt(t.trips), label: plural(t.trips, "trip logged", "trips logged"), icon: "globe", color: "#ffc74d" },
    { value: fmt(t.countries), label: plural(t.countries, "country visited", "countries visited"), icon: "globe", color: "#ff5a6a" },
  ];
  const m = t.byMode;
  if (m.plane.legs) items.push({ value: fmt(m.plane.legs), label: plural(m.plane.legs, "flight taken", "flights taken"), sub: `${fmt(mi(m.plane.km))} miles flown`, icon: "plane", color: MODE_META.plane.color });
  if (m.car.legs) items.push({ value: fmt(m.car.legs), label: plural(m.car.legs, "car ride", "car rides"), sub: `${fmt(mi(m.car.km))} miles driven`, icon: "car", color: MODE_META.car.color });
  if (m.train.legs) items.push({ value: fmt(m.train.legs), label: plural(m.train.legs, "train ride", "train rides"), sub: `${fmt(mi(m.train.km))} miles by rail`, icon: "train", color: MODE_META.train.color });
  if (m.boat.legs) items.push({ value: fmt(m.boat.legs), label: plural(m.boat.legs, "boat trip", "boat trips"), sub: `${fmt(mi(m.boat.km))} miles at sea`, icon: "boat", color: MODE_META.boat.color });
  items.push({ value: fmt(t.travelers), label: plural(t.travelers, "traveler", "travelers"), icon: "user", color: "#b49cff" });
  if (t.videos) items.push({ value: fmt(t.videos), label: plural(t.videos, "recap video made", "recap videos made"), icon: "film", color: "#ffc74d" });
  return items.filter((i) => i.value !== "0");
}

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
