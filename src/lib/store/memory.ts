import { DEFAULT_YEAR_SETTINGS, emptyModeTotals, MODES, randomCarColor, type SiteTotals, type Trip, type UserProfile, type YearSettings } from "../types";
import type { Store, TotalsDelta, TripInput } from "./types";

/** In-process store for local development without MongoDB. Data resets when the server restarts. */
type DB = {
  users: Map<string, UserProfile & { sub: string }>;
  trips: Map<string, Trip & { userId: string }>;
  years: Map<string, YearSettings>;
  totals: Omit<SiteTotals, "countries"> & { countries: Set<string> };
};

const g = globalThis as unknown as { __ttMemDB?: DB };
const db: DB = (g.__ttMemDB ??= {
  users: new Map(),
  trips: new Map(),
  years: new Map(),
  totals: { travelers: 0, trips: 0, legs: 0, km: 0, videos: 0, countries: new Set(), byMode: emptyModeTotals() },
});

const strip = <T extends object>(o: T & { userId?: string; sub?: string }) => {
  const copy = structuredClone(o) as T & { userId?: string; sub?: string };
  delete copy.userId;
  delete copy.sub;
  return copy as T;
};

export const memoryStore: Store = {
  async upsertGoogleUser({ sub, email, name, image }) {
    const existing = [...db.users.values()].find((u) => u.sub === sub);
    if (existing) {
      Object.assign(existing, { email, name, image });
      return { user: strip<UserProfile>(existing), created: false };
    }
    const u = { id: crypto.randomUUID(), sub, email, name, image, home: null, units: "mi" as const, carColor: randomCarColor() };
    db.users.set(u.id, u);
    return { user: strip<UserProfile>(u), created: true };
  },
  async getUser(id) {
    const u = db.users.get(id);
    return u ? strip<UserProfile>(u) : null;
  },
  async setHome(id, home) {
    const u = db.users.get(id);
    if (u) u.home = home;
  },
  async setUnits(id, units) {
    const u = db.users.get(id);
    if (u) u.units = units;
  },
  async listYears(userId) {
    return [...new Set([...db.trips.values()].filter((t) => t.userId === userId).map((t) => t.year))].sort();
  },
  async listTrips(userId, year) {
    return [...db.trips.values()]
      .filter((t) => t.userId === userId && t.year === year)
      .sort((a, b) => a.position - b.position)
      .map((t) => strip<Trip>(t));
  },
  async getTrip(userId, id) {
    const t = db.trips.get(id);
    return t && t.userId === userId ? strip<Trip>(t) : null;
  },
  async createTrip(userId, input: TripInput) {
    const same = [...db.trips.values()].filter((t) => t.userId === userId && t.year === input.year);
    const position = same.reduce((m, t) => Math.max(m, t.position), -1) + 1;
    const t = { ...structuredClone(input), id: crypto.randomUUID(), position, userId };
    db.trips.set(t.id, t);
    return strip<Trip>(t);
  },
  async updateTrip(userId, id, input) {
    const t = db.trips.get(id);
    if (!t || t.userId !== userId) return null;
    const next = { ...t, ...structuredClone(input) };
    if (input.year !== t.year) {
      const same = [...db.trips.values()].filter((x) => x.userId === userId && x.year === input.year);
      next.position = same.reduce((m, x) => Math.max(m, x.position), -1) + 1;
    }
    db.trips.set(id, next);
    return strip<Trip>(next);
  },
  async deleteTrip(userId, id) {
    const t = db.trips.get(id);
    if (!t || t.userId !== userId) return null;
    db.trips.delete(id);
    return strip<Trip>(t);
  },
  async moveTrip(userId, id, dir) {
    const t = db.trips.get(id);
    if (!t || t.userId !== userId) return;
    const list = [...db.trips.values()].filter((x) => x.userId === userId && x.year === t.year).sort((a, b) => a.position - b.position);
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i].position, list[j].position] = [list[j].position, list[i].position];
  },
  async getYearSettings(userId, year) {
    return { year, ...DEFAULT_YEAR_SETTINGS, ...db.years.get(`${userId}:${year}`) };
  },
  async setYearSettings(userId, s) {
    db.years.set(`${userId}:${s.year}`, { ...s });
  },
  async getTotals() {
    const t = db.totals;
    return { travelers: t.travelers, trips: t.trips, legs: t.legs, km: t.km, videos: t.videos, countries: t.countries.size, byMode: structuredClone(t.byMode) };
  },
  async bumpTotals(d: TotalsDelta) {
    const t = db.totals;
    t.travelers += d.travelers ?? 0;
    t.trips += d.trips ?? 0;
    t.legs += d.legs ?? 0;
    t.km += d.km ?? 0;
    t.videos += d.videos ?? 0;
    for (const c of d.countries ?? []) t.countries.add(c);
    for (const m of MODES) {
      t.byMode[m].legs += d.modes?.[m]?.legs ?? 0;
      t.byMode[m].km += d.modes?.[m]?.km ?? 0;
    }
  },
};
