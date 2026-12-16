import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "@/components/icons";
import { RecapStudioLoader } from "@/components/recap-studio-loader";
import { parseYear, requireOnboardedUser } from "@/lib/dal";
import { store } from "@/lib/store";

export const metadata = { title: "Your recap video" };

export default async function RecapPage({ params }: PageProps<"/y/[year]/recap">) {
  const year = parseYear((await params).year);
  if (!year) notFound();
  const user = await requireOnboardedUser();
  const [trips, settings] = await Promise.all([store().listTrips(user.id, year), store().getYearSettings(user.id, year)]);

  return (
    <main className="px-5 safe-top">
      <header className="flex items-center gap-3 py-4">
        <Link href={`/y/${year}`} aria-label="Back to trips" className="grid size-10 place-items-center rounded-full bg-ink text-fog">
          <ChevronLeft />
        </Link>
        <div>
          <p className="text-[11px] font-semibold tracking-[0.3em] text-amber">{year} RECAP</p>
          <h1 className="font-display text-2xl font-bold text-white">Your year, on a globe</h1>
        </div>
      </header>
      {trips.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-line p-6 text-center">
          <p className="font-medium text-white">Add a trip to make your {year} recap</p>
          <Link href={`/y/${year}/trips/new`} className="mt-4 inline-flex h-12 items-center rounded-2xl bg-amber px-6 font-semibold text-night">
            Add a trip
          </Link>
        </div>
      ) : (
        <RecapStudioLoader year={year} trips={trips} home={user.home} units={user.units} settings={settings} carColor={user.carColor} />
      )}
    </main>
  );
}
