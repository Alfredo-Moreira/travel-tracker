export const MODES = ["plane", "car", "train", "boat"] as const;
export type Mode = (typeof MODES)[number];

export type Units = "mi" | "km";
export type VideoFormat = "portrait" | "landscape";
export type ReturnMode = "same" | "different" | "none";
export const VEHICLE_STYLE_IDS = ["realistic", "minimal", "classic"] as const;
export type VehicleStyle = (typeof VEHICLE_STYLE_IDS)[number];
/** The most common real-world car colors. Each user gets one at random, once, and keeps it. */
export const CAR_COLOR_IDS = ["white", "black", "silver", "gray", "blue", "red", "green", "beige"] as const;
export type CarColor = (typeof CAR_COLOR_IDS)[number];

export function randomCarColor(): CarColor {
  return CAR_COLOR_IDS[Math.floor(Math.random() * CAR_COLOR_IDS.length)];
}
/** Stable color for accounts created before car colors existed (same id → same color, forever). */
export function carColorFor(id: string): CarColor {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return CAR_COLOR_IDS[(h >>> 0) % CAR_COLOR_IDS.length];
}

/** A city from the GeoNames-based dataset in src/data/cities.json. */
export type Place = {
  id: number;
  name: string;
  country: string; // ISO-3166 alpha-2
  admin: string; // state / province code (e.g. "WY"), may be empty
  lat: number;
  lon: number;
};

export type Leg = { mode: Mode; from: Place; to: Place };

export type Trip = {
  id: string;
  year: number;
  position: number;
  /** Optional ISO date (YYYY-MM-DD). Only shown in the video when the year's timeline is on. */
  date: string | null;
  outbound: Leg[];
  inbound: Leg[];
  returnMode: ReturnMode;
};

export type UserProfile = {
  id: string;
  email: string;
  name: string;
  image: string | null;
  home: Place | null;
  units: Units;
  carColor: CarColor;
};

export type YearSettings = {
  year: number;
  showTimeline: boolean;
  format: VideoFormat;
  vehicleStyle: VehicleStyle;
};

export type ModeTotals = Record<Mode, { legs: number; km: number }>;

export type SiteTotals = {
  travelers: number;
  trips: number;
  legs: number;
  km: number;
  videos: number;
  countries: number;
  byMode: ModeTotals;
};

export const emptyModeTotals = (): ModeTotals => ({
  plane: { legs: 0, km: 0 },
  car: { legs: 0, km: 0 },
  train: { legs: 0, km: 0 },
  boat: { legs: 0, km: 0 },
});

export const DEFAULT_YEAR_SETTINGS = { showTimeline: false, format: "portrait", vehicleStyle: "realistic" } as const;

export function tripLegs(t: Pick<Trip, "outbound" | "inbound">): Leg[] {
  return [...t.outbound, ...t.inbound];
}
