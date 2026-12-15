import type { Leg, Mode, Place, Trip } from "../types";

/** Sample years that play (at random) in the landing-page hero. Coordinates from GeoNames. */
const P = (id: number, name: string, country: string, admin: string, lat: number, lon: number): Place => ({ id, name, country, admin, lat, lon });

const nyc = P(5128581, "New York", "US", "NY", 40.7128, -74.006);
const london = P(2643743, "London", "GB", "ENG", 51.5074, -0.1278);
const paris = P(2988507, "Paris", "FR", "11", 48.8566, 2.3522);
const sf = P(5391959, "San Francisco", "US", "CA", 37.7749, -122.4194);
const tokyo = P(1850147, "Tokyo", "JP", "40", 35.6762, 139.6503);
const kyoto = P(1857910, "Kyoto", "JP", "22", 35.0116, 135.7681);
const lisbon = P(2267057, "Lisbon", "PT", "14", 38.7223, -9.1393);
const tarifa = P(2510542, "Tarifa", "ES", "AN", 36.0143, -5.6044);
const tangier = P(2530335, "Tangier", "MA", "01", 35.7595, -5.834);

const leg = (mode: Mode, from: Place, to: Place): Leg => ({ mode, from, to });
const mirror = (legs: Leg[]) => [...legs].reverse().map((l) => leg(l.mode, l.to, l.from));

export type Demo = { id: string; home: Place; trips: Trip[]; caption: string };

function trip(id: string, outbound: Leg[], inbound: Leg[], returnMode: Trip["returnMode"]): Trip {
  return { id, year: new Date().getFullYear(), position: 0, date: null, outbound, inbound, returnMode };
}

export const DEMOS: Demo[] = [
  {
    id: "europe",
    home: nyc,
    caption: "New York ✈ London 🚆 Paris ✈ home",
    trips: [trip("d1", [leg("plane", nyc, london), leg("train", london, paris)], [leg("plane", paris, nyc)], "different")],
  },
  {
    id: "japan",
    home: sf,
    caption: "San Francisco ✈ Tokyo 🚆 Kyoto, same way back",
    trips: (() => {
      const out = [leg("plane", sf, tokyo), leg("train", tokyo, kyoto)];
      return [trip("d2", out, mirror(out), "same")];
    })(),
  },
  {
    id: "strait",
    home: lisbon,
    caption: "Lisbon 🚗 Tarifa ⛴️ Tangier, same way back",
    trips: (() => {
      const out = [leg("car", lisbon, tarifa), leg("boat", tarifa, tangier)];
      return [trip("d3", out, mirror(out), "same")];
    })(),
  },
];

export function pickDemo(exceptId?: string): Demo {
  const pool = DEMOS.filter((d) => d.id !== exceptId);
  return pool[Math.floor(Math.random() * pool.length)];
}
