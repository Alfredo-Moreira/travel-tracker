import type { Leg, Mode, Place, ReturnMode, SiteTotals, Trip, Units, UserProfile, YearSettings } from "../types";

export type TripInput = {
  year: number;
  date: string | null;
  outbound: Leg[];
  inbound: Leg[];
  returnMode: ReturnMode;
};

/** Change applied to the site-wide totals shown on the landing page. */
export type TotalsDelta = {
  travelers?: number;
  trips?: number;
  legs?: number;
  km?: number;
  videos?: number;
  countries?: string[]; // added to the set of countries ever logged
  modes?: Partial<Record<Mode, { legs: number; km: number }>>;
};

export interface Store {
  upsertGoogleUser(input: { sub: string; email: string; name: string; image: string | null }): Promise<{ user: UserProfile; created: boolean }>;
  getUser(id: string): Promise<UserProfile | null>;
  setHome(userId: string, home: Place): Promise<void>;
  setUnits(userId: string, units: Units): Promise<void>;

  listYears(userId: string): Promise<number[]>;
  listTrips(userId: string, year: number): Promise<Trip[]>;
  getTrip(userId: string, id: string): Promise<Trip | null>;
  createTrip(userId: string, input: TripInput): Promise<Trip>;
  updateTrip(userId: string, id: string, input: TripInput): Promise<Trip | null>;
  deleteTrip(userId: string, id: string): Promise<Trip | null>;
  moveTrip(userId: string, id: string, dir: -1 | 1): Promise<void>;

  getYearSettings(userId: string, year: number): Promise<YearSettings>;
  setYearSettings(userId: string, s: YearSettings): Promise<void>;

  getTotals(): Promise<SiteTotals>;
  bumpTotals(d: TotalsDelta): Promise<void>;
}
