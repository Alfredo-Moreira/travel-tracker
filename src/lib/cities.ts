import "server-only";
import raw from "@/data/cities.json";
import type { Place } from "./types";
import { countryName } from "./geo";

// Row: [id, name, country, admin, lat, lon, population] sorted by population desc.
type Row = [number, string, string, string, number, number, number];
const ROWS = raw as unknown as Row[];

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();

let index: { name: string[]; country: string[] } | null = null;
function getIndex() {
  if (!index) {
    index = {
      name: ROWS.map((r) => norm(r[1])),
      country: ROWS.map((r) => norm(`${r[2]} ${countryName(r[2])} ${r[3]}`)),
    };
  }
  return index;
}

export type CityHit = Place & { population: number };

/**
 * Prefix search over ~70k world cities. "paris" → Paris FR first (population ranking);
 * "paris, tx" or "paris us" narrows by country / state.
 */
export function searchCities(q: string, limit = 8): CityHit[] {
  const [cityPart, ...rest] = q.split(",");
  let words = norm(cityPart).split(" ").filter(Boolean);
  let filter = norm(rest.join(" "));
  if (!words.length) return [];
  const idx = getIndex();
  const scored: { i: number; s: number }[] = [];
  const full = words.join(" ");
  const tryMatch = (cityQ: string, f: string) => {
    for (let i = 0; i < ROWS.length; i++) {
      const n = idx.name[i];
      let s = 0;
      if (n === cityQ) s = 3;
      else if (n.startsWith(cityQ)) s = 2;
      else if (n.includes(" " + cityQ)) s = 1;
      else continue;
      if (f && !idx.country[i].split(" ").some((w) => w.startsWith(f) || f.split(" ").every((x) => idx.country[i].includes(x))))
        continue;
      scored.push({ i, s });
      if (scored.length > 400) break;
    }
  };
  tryMatch(full, filter);
  // "paris us" without a comma: treat the last word as a country/state filter if nothing matched.
  if (!scored.length && words.length > 1) {
    filter = words[words.length - 1];
    words = words.slice(0, -1);
    tryMatch(words.join(" "), filter);
  }
  scored.sort((a, b) => b.s - a.s || ROWS[b.i][6] - ROWS[a.i][6]);
  return scored.slice(0, limit).map(({ i }) => {
    const r = ROWS[i];
    return { id: r[0], name: r[1], country: r[2], admin: r[3], lat: r[4], lon: r[5], population: r[6] };
  });
}

export function cityById(id: number): Place | null {
  const r = ROWS.find((x) => x[0] === id);
  return r ? { id: r[0], name: r[1], country: r[2], admin: r[3], lat: r[4], lon: r[5] } : null;
}
