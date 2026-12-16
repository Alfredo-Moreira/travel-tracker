// Builds public/geo/countries-50m.json: Natural Earth 1:50m country borders (via `world-atlas`) as TopoJSON,
// with each country's id set to its ISO 3166-1 alpha-2 code (what Place.country uses). Used by the recap video
// to highlight the country you arrive in.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const topo = structuredClone(require("world-atlas/countries-50m.json"));
const iso = require("i18n-iso-countries");
const EXTRA = { Kosovo: "XK" }; // no numeric code in ISO 3166; GeoNames uses XK
let missing = [];
for (const g of topo.objects.countries.geometries) {
  const a2 = g.id ? iso.numericToAlpha2(g.id) : EXTRA[g.properties?.name];
  if (!a2) missing.push(g.properties?.name);
  g.id = a2 ?? null;
  delete g.properties;
}
topo.objects.countries.geometries = topo.objects.countries.geometries.filter((g) => g.id);
writeFileSync(new URL("../public/geo/countries-50m.json", import.meta.url), JSON.stringify(topo));
console.log(`wrote ${topo.objects.countries.geometries.length} countries; skipped: ${missing.join(", ") || "none"}`);
