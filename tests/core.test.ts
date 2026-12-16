import assert from "node:assert/strict";
import { test } from "node:test";
import { distanceKm, formatDistance, legKm, placeLabel } from "../src/lib/geo";
import { buildPlan, frameState } from "../src/lib/recap/plan";
import { yearStats } from "../src/lib/stats";
import type { Place, Trip } from "../src/lib/types";

const P = (id: number, name: string, country: string, admin: string, lat: number, lon: number): Place => ({ id, name, country, admin, lat, lon });
const cheyenne = P(5821086, "Cheyenne", "US", "WY", 41.14, -104.8203);
const denver = P(5419384, "Denver", "US", "CO", 39.7392, -104.9847);
const paris = P(2988507, "Paris", "FR", "11", 48.8534, 2.3488);

const parisTrip: Trip = {
  id: "t1", year: 2026, position: 0, date: "2026-06-01", returnMode: "same",
  outbound: [{ mode: "car", from: cheyenne, to: denver }, { mode: "plane", from: denver, to: paris }],
  inbound: [{ mode: "plane", from: paris, to: denver }, { mode: "car", from: denver, to: cheyenne }],
};

test("great-circle distance Denver → Paris ≈ 7,880 km", () => {
  const d = distanceKm(denver, paris);
  assert.ok(d > 7800 && d < 7950, String(d));
});

test("road legs get a detour factor, flights don't", () => {
  assert.equal(legKm({ mode: "plane", from: denver, to: paris }), distanceKm(denver, paris));
  assert.ok(legKm({ mode: "car", from: cheyenne, to: denver }) > distanceKm(cheyenne, denver));
});

test("units", () => {
  assert.equal(formatDistance(1000, "km"), "1,000 km");
  assert.equal(formatDistance(1000, "mi"), "621 mi");
});

test("labels: US uses state, elsewhere country", () => {
  assert.equal(placeLabel(cheyenne), "Cheyenne, WY");
  assert.equal(placeLabel(paris), "Paris, France");
});

test("year stats count countries (home included) and non-home cities", () => {
  const s = yearStats([parisTrip], cheyenne);
  assert.equal(s.trips, 1);
  assert.equal(s.legs, 4);
  assert.deepEqual(s.countries.sort(), ["FR", "US"]);
  assert.deepEqual(s.cities.map((c) => c.name).sort(), ["Denver", "Paris"]);
  assert.equal(s.byMode.plane.legs, 2);
  assert.equal(s.byMode.car.legs, 2);
});

test("recap plan: continuous timeline, Paris is the major stop, distance ends at total", () => {
  const plan = buildPlan({ year: 2026, trips: [parisTrip], home: cheyenne, showTimeline: false });
  assert.ok(plan.duration > 15 && plan.duration < 45, String(plan.duration));
  for (let i = 1; i < plan.segs.length; i++) assert.ok(Math.abs(plan.segs[i].t0 - plan.segs[i - 1].t1) < 1e-9);
  const major = plan.stops.filter((s) => s.major).map((s) => s.place.name);
  assert.deepEqual(major, ["Paris"]);
  const end = frameState(plan, plan.duration);
  assert.ok(Math.abs(end.distanceKm - yearStats([parisTrip], cheyenne).km) < 1e-6);
});

test("recap plan: camera climbs mid-flight and every frame is finite", () => {
  const plan = buildPlan({ year: 2026, trips: [parisTrip], home: cheyenne, showTimeline: false });
  const flight = plan.legs[1];
  const mid = frameState(plan, (flight.t0 + flight.t1) / 2);
  assert.ok(mid.cam.h > 1, String(mid.cam.h));
  for (let t = 0; t <= plan.duration; t += 1 / 30) {
    const f = frameState(plan, t);
    assert.ok(f.cam.tgt.every(Number.isFinite) && Number.isFinite(f.cam.h), `t=${t}`);
  }
});

test("long years are compressed to stay postable", () => {
  const trips = Array.from({ length: 25 }, (_, i) => ({ ...parisTrip, id: `t${i}`, position: i }));
  const plan = buildPlan({ year: 2026, trips, home: cheyenne, showTimeline: false });
  assert.ok(plan.duration < 180, String(plan.duration)); // Instagram Reels limit
});

test("landing demo trips build finite, short plans", async () => {
  const { DEMOS, pickDemo } = await import("../src/lib/recap/demo-trips");
  assert.equal(DEMOS.length, 3);
  for (const d of DEMOS) {
    const plan = buildPlan({ year: 2026, trips: d.trips, home: d.home, showTimeline: false });
    assert.ok(plan.duration > 10 && plan.duration < 45, `${d.id} ${plan.duration}`);
    for (let t = 0; t <= plan.duration; t += 0.25) assert.ok(Number.isFinite(frameState(plan, t).cam.h));
    // every trip ends back home
    const last = d.trips.at(-1)!;
    const end = [...last.outbound, ...last.inbound].at(-1)!.to;
    assert.equal(end.id, d.home.id);
  }
  assert.notEqual(pickDemo("europe").id, "europe");
});

test("country highlight: only when a leg crosses a border", async () => {
  const { highlightAt } = await import("../src/lib/recap/plan");
  const lyon = P(2996944, "Lyon", "FR", "84", 45.7485, 4.8467);
  const trip: Trip = {
    ...parisTrip,
    outbound: [...parisTrip.outbound, { mode: "train", from: paris, to: lyon }],
    inbound: [{ mode: "plane", from: lyon, to: denver }, { mode: "car", from: denver, to: cheyenne }],
    returnMode: "different",
  };
  const plan = buildPlan({ year: 2026, trips: [trip], home: cheyenne, showTimeline: false });
  // Cheyenne→Denver (US→US): none · Denver→Paris: FR · Paris→Lyon (FR→FR): none · Lyon→Denver: US · Denver→Cheyenne: none
  assert.deepEqual(plan.highlights.map((h) => h.country), ["FR", "US"]);
  const toParis = plan.legs[1];
  assert.equal(highlightAt(plan, toParis.t0 + 0.1), null); // just took off: nothing yet
  assert.equal(highlightAt(plan, toParis.t1)?.country, "FR"); // entering France
  assert.ok(highlightAt(plan, toParis.t1)!.alpha > 0.5);
  assert.equal(highlightAt(plan, toParis.t1 + 1.2), null); // a brief glow, not lit for the whole stay
  const drive = plan.legs[0];
  assert.equal(highlightAt(plan, (drive.t0 + drive.t1) / 2), null); // domestic drive: no highlight
  const toLyon = plan.legs[2];
  assert.equal(highlightAt(plan, (toLyon.t0 + toLyon.t1) / 2), null); // domestic train ride: nothing
});

test("car colors: common colors only, random once, stable per account", async () => {
  const { CAR_COLOR_IDS, carColorFor, randomCarColor } = await import("../src/lib/types");
  const { CAR_PAINT } = await import("../src/lib/recap/vehicles");
  assert.deepEqual([...CAR_COLOR_IDS].sort(), Object.keys(CAR_PAINT).sort());
  assert.ok(CAR_COLOR_IDS.length >= 6 && CAR_COLOR_IDS.length <= 8);
  for (let i = 0; i < 50; i++) assert.ok(CAR_COLOR_IDS.includes(randomCarColor()));
  assert.equal(carColorFor("user-123"), carColorFor("user-123")); // same account → same color, every time
  const spread = new Set(Array.from({ length: 200 }, (_, i) => carColorFor(`u${i}`)));
  assert.ok(spread.size >= 6, `only ${spread.size} colors used`);
});
