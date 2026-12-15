import { notFound } from "next/navigation";
import { TripBuilder } from "@/components/trip-builder";
import { parseYear, requireOnboardedUser } from "@/lib/dal";
import { store } from "@/lib/store";

export const metadata = { title: "Edit trip" };

export default async function EditTrip({ params }: PageProps<"/y/[year]/trips/[id]">) {
  const p = await params;
  const year = parseYear(p.year);
  if (!year) notFound();
  const user = await requireOnboardedUser();
  const [trip, settings] = await Promise.all([store().getTrip(user.id, p.id), store().getYearSettings(user.id, year)]);
  if (!trip) notFound();
  return <TripBuilder year={trip.year} home={user.home} units={user.units} trip={trip} timelineOn={settings.showTimeline} />;
}
