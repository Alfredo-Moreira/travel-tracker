// Builds src/data/cities.json from the GeoNames-based `all-the-cities` package.
// Row format: [id, name, country, admin, lat, lon, population]
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const all = require('all-the-cities')
const KEEP = new Set(['PPLC', 'PPLA', 'PPLA2'])
const rows = all
  .filter((c) => c.population >= 3000 || (KEEP.has(c.featureCode) && c.population >= 500))
  .sort((a, b) => b.population - a.population)
  .map((c) => [c.cityId, c.name, c.country, c.adminCode || '', +c.loc.coordinates[1].toFixed(4), +c.loc.coordinates[0].toFixed(4), c.population])
writeFileSync(new URL('../src/data/cities.json', import.meta.url), JSON.stringify(rows))
console.log(`wrote ${rows.length} cities`)
