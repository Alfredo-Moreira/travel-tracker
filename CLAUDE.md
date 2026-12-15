@AGENTS.md

# Globetrotted (repo: travel-tracker)

Yearly travel-recap app: Google sign-in → set home → add trips (city + plane/car/train/boat, return home
same way / different way / one way) → render a Google-Earth-style globe video in the browser (portrait by default).

## Commands

- `docker compose up --build --watch` — the local stack: app (hot reload via Compose Watch, demo sign-in, console metrics) + MongoDB 8 → http://localhost:3000
- `npm run dev:demo` — without Docker: demo sign-in + in-memory store
- `npm run typecheck` · `npm run lint` · `npm test` · `npm run build` — run all four before committing
- `npm run cities` — rebuild `src/data/cities.json` from `all-the-cities`
- Browser QA: `scripts/qa/*.py` (Playwright). Restart the dev server between runs (in-memory store).

## Architecture rules

- **Next.js 16**: read `node_modules/next/dist/docs/` before using an API you haven't checked. `middleware` is now
  `proxy`; `cacheComponents` is intentionally **off** (every app page is per-user and dynamic). Page props use the
  generated `PageProps<"/route">` type (`npx next typegen`).
- **Session → user only through `src/lib/dal.ts`** (`requireUser`, `requireOnboardedUser`). Never trust ids from the client;
  every store call takes the session user's id.
- **Data goes through the `Store` interface** (`src/lib/store/types.ts`). Change both `mongo.ts` and `memory.ts` together.
- **Mutations are server actions** in `src/app/actions.ts`, validated with zod, then: store write → `bumpTotals` (site-wide
  totals on the landing page) → metrics `count(...)` → `revalidatePath`.
- **Distances** always via `legKm()` (mode-specific detour factor) and shown with `formatDistance(km, user.units)`.
  Store kilometers; convert only for display.
- **The recap video is deterministic**: `buildPlan()` (pure, unit-tested) → `frameState(plan, t)` → `RecapEngine.renderFrame(t)`.
  No `Date.now()`/randomness in rendering; anything random uses `mulberry32` with a fixed seed.
- **Mobile-first UI**: max width `max-w-md`, touch targets ≥ 44 px (`h-12`/`h-14`), brand tokens from `globals.css`
  (`bg-night`, `bg-ink`, `text-mist`, `text-amber`, `text-cyan`…), icons from `src/components/icons.tsx`.
- **Metrics**: development logs every recording to the console (`TELEMETRY_EXPORTER=console`); production pushes OTLP. Add instruments in `src/lib/telemetry.ts`, update `ops/grafana/dashboards/globetrotted.json` and the table in `ops/README.md`.

## Skills in this repo

`.claude/skills/` has step-by-step guides: `recap-video`, `vehicle-styles`, `landing-page`, `add-metric`, `data-model`, `mobile-ui`, `deploy`.
