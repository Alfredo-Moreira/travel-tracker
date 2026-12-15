import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, FilmIcon, PlusIcon } from "@/components/icons";
import { TripCard } from "@/components/trip-card";
import { currentYear, parseYear, requireOnboardedUser } from "@/lib/dal";
import { countryName, formatDistance, MODE_META } from "@/lib/geo";
import { yearStats } from "@/lib/stats";
import { store } from "@/lib/store";
import { MODES } from "@/lib/types";

export default async function YearPage({ params }: PageProps<"/y/[year]">) {
  const year = parseYear((await params).year);
  if (!year) notFound();
  const user = await requireOnboardedUser();
  const [trips, settings] = await Promise.all([
    store().listTrips(user.id, year),
    store().getYearSettings(user.id, year),
  ]);
  const s = yearStats(trips, user.home);
  const now = currentYear();

  return (
    <main className="px-5 safe-top">
      <header className="flex items-center justify-between pt-4 pb-2">
        <Link href={`/y/${year - 1}`} aria-label={`${year - 1}`} className="grid size-10 place-items-center rounded-full bg-ink text-fog">
          <ChevronLeft />
        </Link>
        <div className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.3em] text-amber">MY TRAVEL YEAR</p>
          <h1 className="font-display text-4xl font-bold text-white">{year}</h1>
        </div>
        {year < now ? (
          <Link href={`/y/${year + 1}`} aria-label={`${year + 1}`} className="grid size-10 place-items-center rounded-full bg-ink text-fog">
            <ChevronRight />
          </Link>
        ) : (
          <span className="size-10" />
        )}
      </header>

      <section aria-label="Year totals" className="mt-4 grid grid-cols-3 gap-2">
        <Stat value={formatDistance(s.km, user.units, { compact: true })} label="traveled" wide />
        <Stat value={String(s.trips)} label={s.trips === 1 ? "trip" : "trips"} />
        <Stat value={String(s.countries.length)} label={s.countries.length === 1 ? "country" : "countries"} />
        <Stat value={String(s.cities.length)} label={s.cities.length === 1 ? "city" : "cities"} />
        <div className="col-span-3 flex flex-wrap gap-2">
          {MODES.filter((mo) => s.byMode[mo].legs > 0).map((mo) => (
            <span key={mo} className="rounded-full border border-line bg-ink px-3 py-1 text-xs text-fog">
              <span style={{ color: MODE_META[mo].color }}>●</span> {s.byMode[mo].legs} {MODE_META[mo].verb.toLowerCase()}
              {s.byMode[mo].legs === 1 ? "" : mo === "train" || mo === "boat" ? " rides" : "s"}
            </span>
          ))}
          {s.countries.length > 0 && (
            <span className="truncate rounded-full border border-line bg-ink px-3 py-1 text-xs text-mist">
              {s.countries.map(countryName).join(" · ")}
            </span>
          )}
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-lg font-bold text-white">Trips</h2>
          {settings.showTimeline && <span className="text-xs text-mist">Timeline on</span>}
        </div>
        {trips.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-dashed border-line p-6 text-center">
            <p className="font-medium text-white">No trips in {year} yet</p>
            <p className="mt-1 text-sm text-mist">Add your first one — it takes about ten seconds.</p>
          </div>
        ) : (
          <ol className="space-y-3">
            {trips.map((t, i) => (
              <li key={t.id}>
                <TripCard trip={t} index={i} count={trips.length} units={user.units} home={user.home} showDate={settings.showTimeline} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-6 grid gap-3">
        <Link
          href={`/y/${year}/trips/new`}
          className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-amber font-semibold text-night shadow-[var(--shadow-glow)]"
        >
          <PlusIcon /> Add a trip
        </Link>
        {trips.length > 0 && (
          <Link href={`/y/${year}/recap`} className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-line bg-ink font-semibold text-white">
            <FilmIcon /> Make my {year} recap
          </Link>
        )}
      </div>
    </main>
  );
}

function Stat({ value, label, wide }: { value: string; label: string; wide?: boolean }) {
  return (
    <div className={`rounded-[var(--radius-card)] border border-line bg-ink p-4 ${wide ? "col-span-3" : ""}`}>
      <p className={`font-display font-bold text-white ${wide ? "text-4xl" : "text-2xl"}`}>{value}</p>
      <p className="text-xs text-mist">{label}</p>
    </div>
  );
}
