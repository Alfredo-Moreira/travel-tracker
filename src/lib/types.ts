export const MODES = ["plane", "car", "train", "boat"] as const;
export type Mode = (typeof MODES)[number];

export type Units = "mi" | "km";
export type VideoFormat = "portrait" | "landscape";
export type ReturnMode = "same" | "different" | "none";
export const VEHICLE_STYLE_IDS = ["realistic", "minimal", "classic"] as const;
export type VehicleStyle = (typeof VEHICLE_STYLE_IDS)[number];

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
