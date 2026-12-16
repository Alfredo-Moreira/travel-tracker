---
name: recap-video
description: Change the globe recap video — camera moves, pacing, vehicles, labels, cards, transport modes, formats or MP4 export. Use for any work in src/lib/recap/ or the recap studio.
---

# Working on the recap video

The video is rendered **in the browser** and must be **deterministic** (same trips → same frames).

## Pipeline

1. `src/lib/recap/plan.ts` — `buildPlan({ year, trips, home, showTimeline })` turns trips into segments
   (`intro → [flyto → (leg → arrive)*]* → outro`), leg paths (flights lifted into an arc, boats bulge sideways)
   and stops. Durations scale with log(distance); the whole year is compressed toward `MAX_SECONDS`.
   `frameState(plan, t)` returns the camera `{ tgt, h }` (unit vector + altitude in Earth radii), the active leg and
   the running distance. **Pure and unit-tested** (`tests/core.test.ts`).
2. `src/lib/recap/engine.ts` — `RecapEngine` draws one frame: three.js globe (custom shader: texture × sun ×
   limb haze), atmosphere shell, stars → copied into a 2D canvas → overlays from `draw.ts` (routes with glow, pins with
   city labels, vehicles, HUD cards, stats). Vehicle artwork and effects: see the `vehicle-styles` skill.
   Options: `vehicleStyle`, `scale` (render resolution; the landing demo uses 0.5), `setPlan()` to swap plans. Portrait 1080×1920 (vfov 40°), landscape 1920×1080 (vfov 30°), with a view
   offset that keeps the subject clear of the cards.
3. `src/lib/recap/export.ts` — renders frame-by-frame at 30 fps into WebCodecs H.264 + `mp4-muxer`; falls back to
   real-time `MediaRecorder` capture. Reports to `/api/telemetry`.
   **Country highlight:** `buildHighlights()` in `plan.ts` lights up the destination country only on legs that cross a
   border, as a brief glow: it rises over the last ~0.9 s of the leg, peaks on arrival and is gone ~1 s later.
   `highlightAt(plan, t)` gives the country and strength.
   The engine draws that country from `public/geo/countries-50m.json` (Natural Earth 1:50m, ids = ISO alpha-2; rebuild
   with `npm run countries`) into an equirectangular mask (red = fill, green = border) that the globe shader samples,
   so the glow follows the curvature and is hidden on the far side.
4. `src/components/recap-studio.tsx` — preview / export UI (client-only via `recap-studio-loader.tsx`).

World frame matches three.js sphere UVs: `v3(lat, lon) = [cos φ cos λ, sin φ, −cos φ sin λ]` (y is north).

## Common changes

- **New transport mode**: add it to `MODES` + `MODE_META` (`src/lib/types.ts`, `src/lib/geo.ts`), a detour factor in
  `DETOUR`, an icon in `components/icons.tsx`, artwork for every look in `vehicles.ts` (+ `SIZE` row), a line style in
  `engine.ts` (routes section), and the zod enum is derived from `MODES` automatically.
- **Pacing**: leg duration formula and `arrive` holds in `buildPlan`; keep tests green (duration bounds).
- **Camera**: `frameState` → the `leg` case (short hops keep both ends framed; long legs climb to `peak` mid-way).
  Run the numeric check in the tests (`camera climbs mid-flight`).
- **Text**: fonts come from `next/font` (`poppins` display, `inter` body) and are passed in as CSS families; always draw
  text through `draw.ts#text` (handles letter-spacing, shadow, truncation).

## Verify

```bash
npm test
AUTH_DEMO=1 npx next dev -p 3100 &
python3 scripts/qa/recap_frames.py "1,6,10.5,20" portrait     # frames → /tmp/globetrotted-qa
python3 scripts/qa/export.py                                    # full MP4 export in headless Chromium
```

Look at the frames (busiest moments: mid-flight, an arrival card, the outro stats). Headless uses SwiftShader, so
export takes ~2 min for a 30 s video; real phones are much faster. Restart the dev server between QA runs.
