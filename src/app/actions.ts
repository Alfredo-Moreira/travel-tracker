"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { requireUser } from "@/lib/dal";
import { legKm } from "@/lib/geo";
import { store } from "@/lib/store";
import { count } from "@/lib/telemetry";
import { emptyModeTotals, MODES, tripLegs, VEHICLE_STYLE_IDS, type Trip } from "@/lib/types";

const PlaceZ = z.object({
  id: z.number().int(),
  name: z.string().min(1).max(120),
  country: z.string().length(2),
  admin: z.string().max(20),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
const LegZ = z.object({ mode: z.enum(MODES), from: PlaceZ, to: PlaceZ });
const TripZ = z.object({
  year: z.number().int().min(1950).max(2100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  outbound: z.array(LegZ).min(1).max(40),
  inbound: z.array(LegZ).max(40),
  returnMode: z.enum(["same", "different", "none"]),
});

export async function signInWithGoogle(formData: FormData) {
  const to = String(formData.get("callbackUrl") || "/app");
  await signIn("google", { redirectTo: to });
}
export async function signInDemo() {
  await signIn("demo", { redirectTo: "/app" });
}
export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

export async function setHomeAction(raw: unknown, next?: string) {
  const user = await requireUser();
  const home = PlaceZ.parse(raw);
  await store().setHome(user.id, home);
  count("homeSet", 1, { first_time: String(!user.home), country: home.country });
  revalidatePath("/", "layout");
  if (next) redirect(next);
}

export async function setUnitsAction(units: "mi" | "km") {
  const user = await requireUser();
  await store().setUnits(user.id, z.enum(["mi", "km"]).parse(units));
  revalidatePath("/", "layout");
}

function tripTotals(t: Pick<Trip, "outbound" | "inbound">) {
  const legs = tripLegs(t);
  const modes = emptyModeTotals();
  for (const l of legs) {
    modes[l.mode].legs += 1;
    modes[l.mode].km += legKm(l);
  }
  return {
    legs: legs.length,
    km: legs.reduce((s, l) => s + legKm(l), 0),
    countries: [...new Set(legs.flatMap((l) => [l.from.country, l.to.country]))],
    modes,
  };
}

/** a − b per transport mode (for keeping site totals in step with edits and deletes). */
function modeDelta(a: ReturnType<typeof tripTotals>["modes"], b?: ReturnType<typeof tripTotals>["modes"]) {
  const out = emptyModeTotals();
  for (const m of MODES) out[m] = { legs: a[m].legs - (b?.[m].legs ?? 0), km: a[m].km - (b?.[m].km ?? 0) };
  return out;
}

export async function saveTripAction(raw: unknown, id?: string) {
  const user = await requireUser();
  const input = TripZ.parse(raw);
  const s = store();
  const prev = id ? await s.getTrip(user.id, id) : null;
  if (id && !prev) throw new Error("Trip not found");
  const saved = id ? await s.updateTrip(user.id, id, input) : await s.createTrip(user.id, input);
  if (!saved) throw new Error("Could not save trip");

  // Site-wide totals shown on the landing page.
  const now = tripTotals(saved);
  const before = prev ? tripTotals(prev) : null;
  await s.bumpTotals({
    trips: prev ? 0 : 1,
    legs: now.legs - (before?.legs ?? 0),
    km: now.km - (before?.km ?? 0),
    countries: now.countries,
    modes: modeDelta(now.modes, before?.modes),
  });

  // Metrics
  count("tripsSaved", 1, { kind: prev ? "update" : "create", return_mode: saved.returnMode });
  for (const l of tripLegs(saved)) count("legs", 1, { mode: l.mode });
  count("distanceKm", Math.max(0, now.km - (before?.km ?? 0)));

  revalidatePath(`/y/${saved.year}`);
  if (prev && prev.year !== saved.year) revalidatePath(`/y/${prev.year}`);
  redirect(`/y/${saved.year}`);
}

export async function deleteTripAction(id: string) {
  const user = await requireUser();
  const t = await store().deleteTrip(user.id, z.string().uuid().parse(id));
  if (t) {
    const tt = tripTotals(t);
    await store().bumpTotals({ trips: -1, legs: -tt.legs, km: -tt.km, modes: modeDelta(emptyModeTotals(), tt.modes) });
    count("tripsDeleted", 1);
    revalidatePath(`/y/${t.year}`);
  }
}

export async function moveTripAction(id: string, dir: -1 | 1) {
  const user = await requireUser();
  await store().moveTrip(user.id, z.string().uuid().parse(id), dir === -1 ? -1 : 1);
  revalidatePath("/y/[year]", "page");
}

export async function setYearSettingsAction(raw: unknown) {
  const user = await requireUser();
  const s = z
    .object({
      year: z.number().int(),
      showTimeline: z.boolean(),
      format: z.enum(["portrait", "landscape"]),
      vehicleStyle: z.enum(VEHICLE_STYLE_IDS),
    })
    .parse(raw);
  await store().setYearSettings(user.id, s);
  revalidatePath(`/y/${s.year}`, "layout");
}
