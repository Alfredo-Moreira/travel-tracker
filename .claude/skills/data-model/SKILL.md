---
name: data-model
description: Change what is stored — users, trips, legs, year settings or site-wide totals — in MongoDB and the in-memory dev store. Use when adding a field, a query, a collection or a new server action.
---

# Data model

All persistence goes through the `Store` interface (`src/lib/store/types.ts`), implemented twice:

- `mongo.ts` — MongoDB Atlas (production). One `MongoClient` per serverless instance, cached on `globalThis`.
  Indexes are created on first connect.
- `memory.ts` — in-process maps for local dev/QA (used when `MONGODB_URI` is unset; refused in production).

**Always change both.** `store()` in `index.ts` picks one.

## Collections

| Collection | Shape | Notes |
|---|---|---|
| `users` | `_id` (uuid), `sub` (`google:<sub>`), email, name, image, `home: Place \| null`, `units: "mi" \| "km"`, `carColor` | unique index on `sub`; upserted in the Auth.js `jwt` callback; `carColor` is picked at random on insert (`$setOnInsert`) and never changed — older docs fall back to `carColorFor(_id)` |
| `trips` | `_id`, `userId`, `year`, `position`, `date?`, `outbound: Leg[]`, `inbound: Leg[]`, `returnMode` | index `{userId, year, position}`; legs embed full `Place` snapshots |
| `years` | `_id = "<userId>:<year>"`, `showTimeline`, `format`, `vehicleStyle` | defaults in `DEFAULT_YEAR_SETTINGS` (timeline off, portrait, realistic) |
| `site_totals` | `_id = "site"`, travelers, trips, legs, km, videos, `countries: string[]`, `byMode.<mode>.{legs,km}` | public counters on the landing page (rotating ticker) |

`Place = { id (GeoNames), name, country (ISO-2), admin, lat, lon }` — snapshot it; never look cities up again at render time.

## Rules

- Every method takes the **session user's id** (from `requireUser()`); filter every query by `userId`.
- Validate input with zod in the server action (`src/app/actions.ts`) before calling the store.
- Keep `site_totals` consistent: actions call `bumpTotals` with **deltas** (create +, update new−old, delete −),
  including per-mode `modes` deltas (`modeDelta()` in `actions.ts`).
  Countries is a set (`$addToSet`) and is never decremented.
- Distances are not stored per trip; compute with `legKm()` / `yearStats()` so the detour factors stay in one place.
- New field on an existing document → read it with a default in `toUser`/`toTrip` (old docs won't have it).
