import type { Leg, Mode, Place, Units } from "./types";

const R_KM = 6371.0088;

export function distanceKm(a: Pick<Place, "lat" | "lon">, b: Pick<Place, "lat" | "lon">): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Road / rail / sea routes are longer than the straight line; a simple detour factor keeps totals honest. */
const DETOUR: Record<Mode, number> = { plane: 1.0, car: 1.2, train: 1.15, boat: 1.1 };

export function legKm(leg: Leg): number {
  return distanceKm(leg.from, leg.to) * DETOUR[leg.mode];
}

export function toUnits(km: number, units: Units): number {
  return units === "mi" ? km * 0.621371 : km;
}

export function formatDistance(km: number, units: Units, opts: { compact?: boolean } = {}): string {
  const v = toUnits(km, units);
  if (opts.compact && v >= 100000) {
    return `${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v)} ${units}`;
  }
  return `${Math.round(v).toLocaleString("en-US")} ${units}`;
}

let countryNames: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  try {
    countryNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return countryNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** Admin codes are readable for a few countries (US states, CA provinces handled below). */
const CA: Record<string, string> = {
  "01": "AB", "02": "BC", "03": "MB", "04": "NB", "05": "NL", "07": "NS", "08": "ON", "09": "PE",
  "10": "QC", "11": "SK", "12": "YT", "13": "NT", "14": "NU",
};
export function adminLabel(p: Pick<Place, "country" | "admin">): string {
  if (p.country === "US") return p.admin;
  if (p.country === "CA") return CA[p.admin] ?? "";
  return "";
}

/** "Cheyenne, WY" for US/CA, "Paris, France" elsewhere. */
export function placeLabel(p: Place): string {
  const a = adminLabel(p);
  return a ? `${p.name}, ${a}` : `${p.name}, ${countryName(p.country)}`;
}

/** Secondary line used on map labels: "WYOMING · US" style. */
export function placeSubLabel(p: Place): string {
  const a = adminLabel(p);
  return a ? `${a} · ${countryName(p.country)}` : countryName(p.country);
}

export function samePlace(a: Place, b: Place): boolean {
  return a.id === b.id || (Math.abs(a.lat - b.lat) < 1e-3 && Math.abs(a.lon - b.lon) < 1e-3);
}

export const MODE_META: Record<Mode, { label: string; verb: string; color: string; emoji: string }> = {
  plane: { label: "Plane", verb: "Flight", color: "#FFC74D", emoji: "✈️" },
  car: { label: "Car", verb: "Drive", color: "#59EBFF", emoji: "🚗" },
  train: { label: "Train", verb: "Train", color: "#B49CFF", emoji: "🚆" },
  boat: { label: "Boat", verb: "Boat", color: "#3DDC97", emoji: "⛴️" },
};

/** Suggest a sensible default mode for a hop of this length. */
export function suggestMode(km: number): Mode {
  if (km < 400) return "car";
  return "plane";
}
