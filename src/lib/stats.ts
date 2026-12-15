import { legKm, samePlace } from "./geo";
import type { Mode, Place, Trip } from "./types";
import { tripLegs } from "./types";

export type YearStats = {
  trips: number;
  legs: number;
  km: number;
  byMode: Record<Mode, { legs: number; km: number }>;
  countries: string[]; // distinct ISO codes, home country included
  cities: Place[]; // distinct non-home places visited
};

export function yearStats(trips: Trip[], home: Place | null): YearStats {
  const byMode: YearStats["byMode"] = {
    plane: { legs: 0, km: 0 },
    car: { legs: 0, km: 0 },
    train: { legs: 0, km: 0 },
    boat: { legs: 0, km: 0 },
  };
  const countries = new Set<string>();
  const cities = new Map<number, Place>();
  let km = 0;
  let legs = 0;
  for (const t of trips) {
    for (const l of tripLegs(t)) {
      const d = legKm(l);
      km += d;
      legs++;
      byMode[l.mode].legs++;
      byMode[l.mode].km += d;
      for (const p of [l.from, l.to]) {
        countries.add(p.country);
        if (!home || !samePlace(p, home)) cities.set(p.id, p);
      }
    }
  }
  return { trips: trips.length, legs, km, byMode, countries: [...countries], cities: [...cities.values()] };
}

export function tripKm(t: Trip): number {
  return tripLegs(t).reduce((s, l) => s + legKm(l), 0);
}
