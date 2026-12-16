import "server-only";
import { MongoClient, type Collection, type Db } from "mongodb";
import { carColorFor, DEFAULT_YEAR_SETTINGS, MODES, randomCarColor, type ModeTotals, type SiteTotals, type Trip, type UserProfile, type YearSettings } from "../types";
import type { Store, TotalsDelta, TripInput } from "./types";

type UserDoc = Omit<UserProfile, "id"> & { _id: string; sub: string; createdAt: Date; lastLoginAt: Date };
type TripDoc = Omit<Trip, "id"> & { _id: string; userId: string; createdAt: Date; updatedAt: Date };
type YearDoc = YearSettings & { _id: string; userId: string };
type TotalsDoc = { _id: "site"; travelers: number; trips: number; legs: number; km: number; videos: number; countries: string[]; byMode?: Partial<ModeTotals> };

// Reuse one client per serverless instance (and across dev hot reloads).
const g = globalThis as unknown as { __ttMongo?: Promise<Db> };
function getDb(): Promise<Db> {
  if (!g.__ttMongo) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    const client = new MongoClient(uri, { appName: "globetrotted", maxPoolSize: 10 });
    g.__ttMongo = client.connect().then(async (c) => {
      const db = c.db(process.env.MONGODB_DB || "globetrotted");
      await Promise.all([
        db.collection("users").createIndex({ sub: 1 }, { unique: true }),
        db.collection("trips").createIndex({ userId: 1, year: 1, position: 1 }),
      ]).catch(() => undefined);
      return db;
    });
    g.__ttMongo.catch(() => (g.__ttMongo = undefined));
  }
  return g.__ttMongo;
}
const users = async () => (await getDb()).collection<UserDoc>("users");
const trips = async () => (await getDb()).collection<TripDoc>("trips");
const years = async () => (await getDb()).collection<YearDoc>("years");
const totals = async () => (await getDb()).collection<TotalsDoc>("site_totals");

function toUser(d: UserDoc): UserProfile {
  return { id: d._id, email: d.email, name: d.name, image: d.image, home: d.home ?? null, units: d.units ?? "mi", carColor: d.carColor ?? carColorFor(d._id) };
}
function toTrip(d: TripDoc): Trip {
  return {
    id: d._id, year: d.year, position: d.position, date: d.date ?? null,
    outbound: d.outbound, inbound: d.inbound ?? [], returnMode: d.returnMode ?? "none",
  };
}
async function nextPosition(c: Collection<TripDoc>, userId: string, year: number) {
  const last = await c.find({ userId, year }).sort({ position: -1 }).limit(1).next();
  return last ? last.position + 1 : 0;
}

export const mongoStore: Store = {
  async upsertGoogleUser({ sub, email, name, image }) {
    const c = await users();
    const now = new Date();
    const res = await c.findOneAndUpdate(
      { sub },
      {
        $set: { email, name, image, lastLoginAt: now },
        $setOnInsert: { _id: crypto.randomUUID(), sub, home: null, units: "mi", carColor: randomCarColor(), createdAt: now },
      },
      { upsert: true, returnDocument: "after", includeResultMetadata: true },
    );
    const doc = res.value!;
    return { user: toUser(doc), created: !res.lastErrorObject?.updatedExisting };
  },
  async getUser(id) {
    const d = await (await users()).findOne({ _id: id });
    return d ? toUser(d) : null;
  },
  async setHome(id, home) {
    await (await users()).updateOne({ _id: id }, { $set: { home } });
  },
  async setUnits(id, units) {
    await (await users()).updateOne({ _id: id }, { $set: { units } });
  },
  async listYears(userId) {
    const ys = await (await trips()).distinct("year", { userId });
    return (ys as number[]).sort();
  },
  async listTrips(userId, year) {
    const docs = await (await trips()).find({ userId, year }).sort({ position: 1 }).toArray();
    return docs.map(toTrip);
  },
  async getTrip(userId, id) {
    const d = await (await trips()).findOne({ _id: id, userId });
    return d ? toTrip(d) : null;
  },
  async createTrip(userId, input: TripInput) {
    const c = await trips();
    const now = new Date();
    const doc: TripDoc = {
      _id: crypto.randomUUID(), userId, ...input,
      position: await nextPosition(c, userId, input.year), createdAt: now, updatedAt: now,
    };
    await c.insertOne(doc);
    return toTrip(doc);
  },
  async updateTrip(userId, id, input) {
    const c = await trips();
    const prev = await c.findOne({ _id: id, userId });
    if (!prev) return null;
    const position = prev.year === input.year ? prev.position : await nextPosition(c, userId, input.year);
    const d = await c.findOneAndUpdate(
      { _id: id, userId },
      { $set: { ...input, position, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    return d ? toTrip(d) : null;
  },
  async deleteTrip(userId, id) {
    const d = await (await trips()).findOneAndDelete({ _id: id, userId });
    return d ? toTrip(d) : null;
  },
  async moveTrip(userId, id, dir) {
    const c = await trips();
    const t = await c.findOne({ _id: id, userId });
    if (!t) return;
    const other = await c
      .find({ userId, year: t.year, position: dir < 0 ? { $lt: t.position } : { $gt: t.position } })
      .sort({ position: dir < 0 ? -1 : 1 })
      .limit(1)
      .next();
    if (!other) return;
    await c.bulkWrite([
      { updateOne: { filter: { _id: t._id }, update: { $set: { position: other.position } } } },
      { updateOne: { filter: { _id: other._id }, update: { $set: { position: t.position } } } },
    ]);
  },
  async getYearSettings(userId, year) {
    const d = await (await years()).findOne({ _id: `${userId}:${year}` });
    return {
      year,
      showTimeline: d?.showTimeline ?? DEFAULT_YEAR_SETTINGS.showTimeline,
      format: d?.format ?? DEFAULT_YEAR_SETTINGS.format,
      vehicleStyle: d?.vehicleStyle ?? DEFAULT_YEAR_SETTINGS.vehicleStyle,
    };
  },
  async setYearSettings(userId, s) {
    await (await years()).updateOne({ _id: `${userId}:${s.year}` }, { $set: { ...s, userId } }, { upsert: true });
  },
  async getTotals(): Promise<SiteTotals> {
    const d = await (await totals()).findOne({ _id: "site" });
    return {
      travelers: d?.travelers ?? 0, trips: d?.trips ?? 0, legs: d?.legs ?? 0,
      km: d?.km ?? 0, videos: d?.videos ?? 0, countries: d?.countries?.length ?? 0,
      byMode: Object.fromEntries(
        MODES.map((m) => [m, { legs: d?.byMode?.[m]?.legs ?? 0, km: d?.byMode?.[m]?.km ?? 0 }]),
      ) as ModeTotals,
    };
  },
  async bumpTotals(d: TotalsDelta) {
    const modeInc: Record<string, number> = {};
    for (const m of MODES) {
      if (d.modes?.[m]?.legs) modeInc[`byMode.${m}.legs`] = d.modes[m]!.legs;
      if (d.modes?.[m]?.km) modeInc[`byMode.${m}.km`] = d.modes[m]!.km;
    }
    await (await totals()).updateOne(
      { _id: "site" },
      {
        $inc: { travelers: d.travelers ?? 0, trips: d.trips ?? 0, legs: d.legs ?? 0, km: d.km ?? 0, videos: d.videos ?? 0, ...modeInc },
        $addToSet: { countries: { $each: d.countries ?? [] } },
      },
      { upsert: true },
    );
  },
};
