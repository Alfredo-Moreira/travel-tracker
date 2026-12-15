/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { demoLoginEnabled } from "@/auth";
import { signInDemo, signInWithGoogle } from "@/app/actions";
import { Wordmark } from "@/components/brand";
import { CarIcon, FilmIcon, GlobeIcon, PlaneIcon } from "@/components/icons";
import { getCurrentUser } from "@/lib/dal";
import { store } from "@/lib/store";

export default async function Landing() {
  const user = await getCurrentUser();
  if (user) redirect("/app");
  const totals = await store().getTotals().catch(() => null);
  const miles = totals ? Math.round(totals.km * 0.621371) : 0;
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { notation: n >= 100000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);

  return (
    <main className="starfield relative mx-auto flex min-h-dvh max-w-md flex-col px-5 safe-top safe-bottom">
      <header className="flex items-center justify-between py-4">
        <Wordmark />
      </header>

      <section className="relative mt-2 overflow-hidden rounded-[1.75rem] border border-line">
        <img src="/brand/hero.jpg" alt="A plane flying over Greenland on a satellite globe" className="h-[46vh] min-h-72 w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5">
          <p className="text-xs font-semibold tracking-[0.3em] text-amber">YOUR YEAR IN TRAVEL</p>
          <h1 className="mt-1 font-display text-[2.1rem] leading-[1.05] font-bold text-white">
            Every trip.
            <br />
            One cinematic globe.
          </h1>
        </div>
      </section>

      <p className="mt-5 text-[15px] leading-relaxed text-mist">
        Add where you went and how you got there — plane, car, train or boat. At the end of the year, get a
        Google-Earth-style video of it all, ready for Instagram and TikTok.
      </p>

      <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-[12px] text-fog">
        <li className="rounded-2xl bg-ink p-3">
          <GlobeIcon className="mx-auto mb-1 text-cyan" />
          Set home once
        </li>
        <li className="rounded-2xl bg-ink p-3">
          <span className="mx-auto mb-1 flex w-fit gap-1 text-amber">
            <PlaneIcon size={18} />
            <CarIcon size={18} />
          </span>
          Add each stop
        </li>
        <li className="rounded-2xl bg-ink p-3">
          <FilmIcon className="mx-auto mb-1 text-coral" />
          Export the video
        </li>
      </ul>

      {totals && totals.travelers > 0 && (
        <section aria-label="Globetrotted so far" className="mt-6 rounded-[var(--radius-card)] border border-line bg-ink/70 p-4">
          <p className="text-[11px] font-semibold tracking-[0.25em] text-mist">GLOBETROTTED SO FAR</p>
          <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
            {[
              [fmt(totals.travelers), "travelers"],
              [fmt(totals.trips), "trips"],
              [fmt(miles), "miles"],
              [fmt(totals.countries), "countries"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="font-display text-xl font-bold text-white">{v}</dd>
                <dd className="text-[11px] text-mist">{l}</dd>
              </div>
            ))}
          </dl>
          {totals.videos > 0 && <p className="mt-3 text-center text-xs text-mist">{fmt(totals.videos)} recap videos made</p>}
        </section>
      )}

      <div className="mt-auto space-y-3 pt-8">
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
        <p className="text-center text-[11px] text-mist">Free. Your trips are private to you.</p>
      </div>
    </main>
  );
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
