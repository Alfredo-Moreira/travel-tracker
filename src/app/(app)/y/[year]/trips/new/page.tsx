import { notFound } from "next/navigation";
import { TripBuilder } from "@/components/trip-builder";
import { parseYear, requireOnboardedUser } from "@/lib/dal";
import { store } from "@/lib/store";

export const metadata = { title: "New trip" };

export default async function NewTrip({ params }: PageProps<"/y/[year]/trips/new">) {
  const year = parseYear((await params).year);
  if (!year) notFound();
  const user = await requireOnboardedUser();
  const settings = await store().getYearSettings(user.id, year);
  return <TripBuilder year={year} home={user.home} units={user.units} timelineOn={settings.showTimeline} />;
}
