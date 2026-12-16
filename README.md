# Globetrotted — your year in travel

Log every trip of the year in seconds — **city → how you got there** — and get a cinematic,
Google-Earth-style globe video of your year for Instagram Reels and TikTok.

- **Google sign-in only.** Set your home city once.
- **Add trips fast.** Pick the next city (world-cities autocomplete), then plane / car / train / boat.
  Finish with *Same way back*, *Different way*, or *Not yet / one way*.
- **Organized by year.** Add everything at once in December or keep it up as you go.
- **Optional timeline.** Dates are optional; turn the timeline on to order trips by date and show dates in the video.
- **The video.** Rendered in the browser (WebGL + WebCodecs → H.264 MP4). Portrait 1080×1920 by default, or landscape 1920×1080. Nothing is uploaded.
- **Country highlight**: when a leg crosses a border, the country you arrive in glows softly (trips within a country don't).
- **Vehicle looks**: Realistic (shaded airliner with contrails, train cars that follow the track, ferry wake), Minimal badges, or Classic icons.
- **Miles or kilometers**, distinct **countries** and **cities** per year.
- **Landing page**: a sample trip plays live on the globe (one of three, at random), an animated plane/car/train/boat strip, and rotating site-wide totals (trips, countries, flights/drives/trains/boats and miles by each).
- **Metrics** via OpenTelemetry → your collector → Prometheus → Grafana (dashboard included).

## Stack

| | |
|---|---|
| App | Next.js 16 (App Router, server actions), React 19, TypeScript, Tailwind CSS 4 — mobile-first, installable (PWA manifest) |
| Auth | Auth.js v5, Google provider, JWT sessions; our own `users` collection |
| Data | MongoDB Atlas (`users`, `trips`, `years`, `site_totals`); in-memory store for local dev |
| Cities | ~70k GeoNames cities (pop ≥ 3k + capitals) bundled in `src/data/cities.json`, searched server-side |
| Video | three.js globe (NASA Blue Marble + Natural Earth relief), 2D canvas overlays, WebCodecs + `mp4-muxer` (MediaRecorder fallback) |
| Metrics | `@opentelemetry/sdk-metrics` OTLP/HTTP push in production (flushed with `after()`); printed to the console in development |

## Run locally (Docker)

```bash
docker compose up --build --watch   # first run installs deps in the image (~1–2 min)
open http://localhost:3000          # → "Try the local demo account"
```

- **app** — Next.js dev server with hot reload (`--watch` syncs your edits and `git pull`s into the container;
  without `--watch` the container keeps the code it was built with), demo sign-in on, metrics printed to the
  console as `[metric] globetrotted.trips.saved +1 kind=create …` (`docker compose logs -f app`).
- **mongo** — MongoDB 8 on `localhost:27017` (open it in Compass); data persists in the `mongo_data` volume.
- Real Google sign-in locally: put `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` in `.env.local` and add
  `http://localhost:3000/api/auth/callback/google` to the OAuth client.
- `package.json` changes rebuild the image automatically while watching. `docker compose down -v` resets everything, data included.

Without Docker: `npm install && cp .env.example .env.local && npm run dev:demo` (in-memory store when `MONGODB_URI` is empty).

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Browser QA (Playwright, Python): `scripts/qa/` — smoke test, frame renders of the video, full MP4 export.

## Deploy (Vercel + MongoDB Atlas)

1. **Atlas:** create a cluster and a database user. Under *Network Access* allow `0.0.0.0/0`
   (Vercel functions have no fixed IPs) — or use Vercel's Atlas integration. Copy the `mongodb+srv://` URI.
2. **Google OAuth:** create a *Web application* OAuth client. Redirect URI:
   `https://<your-domain>/api/auth/callback/google` (and the localhost one for dev).
3. **Vercel:** import the repo, set env vars from `.env.example`: `AUTH_SECRET`, `AUTH_GOOGLE_ID`,
   `AUTH_GOOGLE_SECRET`, `MONGODB_URI`, and optionally `OTEL_EXPORTER_OTLP_ENDPOINT` + `OTEL_EXPORTER_OTLP_HEADERS`.
   Do **not** set `AUTH_DEMO` in production (it is ignored there anyway).
4. **Metrics (optional):** see [`ops/README.md`](ops/README.md) for the NAS stack and Cloudflare Tunnel.

## Project map

```
src/app/                    routes: landing, /onboarding, /profile, /y/[year], /y/[year]/trips/*, /y/[year]/recap
src/app/actions.ts          server actions (home, units, trips, year settings) + totals + metrics
src/app/api/                auth, city search, browser telemetry
src/lib/store/              Store interface → mongo.ts | memory.ts
src/lib/recap/              plan.ts (timeline + camera) · engine.ts (three.js + overlays) · export.ts (MP4)
src/lib/telemetry.ts        OpenTelemetry instruments
ops/                        collector, Prometheus, Grafana (+ dashboard) for the NAS
.claude/skills/             how-tos for working on this repo with Claude
```

## Credits

Earth imagery: NASA Blue Marble (public domain) with Natural Earth shaded relief (public domain). Country borders: Natural Earth (public domain) via `world-atlas`.
City data: GeoNames (CC BY 4.0) via `all-the-cities`. Fonts: Poppins and Inter (SIL OFL 1.1).
