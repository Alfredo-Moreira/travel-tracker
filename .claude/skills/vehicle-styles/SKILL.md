---
name: vehicle-styles
description: Design, add or tune how the plane, car, train and boat look in the recap video (the Realistic / Minimal / Classic looks, contrails, wakes, train cars, sizes). Use for any change to vehicle artwork or a new vehicle look.
---

# Vehicle looks in the recap video

Users pick a look per year in the recap studio ("Vehicle look"); it is saved as `YearSettings.vehicleStyle`
(`realistic` default · `minimal` · `classic`).

## Where things live

| File | What |
|---|---|
| `src/lib/types.ts` | `VEHICLE_STYLE_IDS`, `VehicleStyle`, `DEFAULT_YEAR_SETTINGS` |
| `src/lib/recap/vehicles.ts` | artwork: `drawVehicle(ctx, style, mode, x, y, angle, size)`, `planeShadow`, `trainCar`, `VEHICLE_STYLES` (labels for the picker) |
| `src/lib/recap/engine.ts` → `drawMoving()` | placement + effects: on-screen `SIZE` table per look/mode, plane contrails, boat foam + V-wake, realistic train = locomotive + 2 cars that follow the projected track |
| `src/components/recap-studio.tsx` | picker with live `StylePreview` tiles; `pickStyle` swaps the look on the running engine (`engine.setVehicleStyle`) without rebuilding |

## Car colors

Each user's car has one of 8 common colors (`CAR_COLOR_IDS` in `types.ts`: white, black, silver, gray, blue, red,
green, beige), chosen at random when the account is created and then kept (`UserProfile.carColor`). Paint, glass and
outline per color live in `CAR_PAINT` (`vehicles.ts`); realistic and classic cars use it, minimal badges don't. The
landing demo picks a random color per sample trip. Keep the palette to everyday car colors.

## Drawing conventions

- Top-down, **nose toward +x**, centred on (0,0). Draw in a 30-unit box: the caller scales by `size / 30`, so `size`
  ≈ on-screen length in px. Minimal badges ignore rotation except for the heading pointer.
- Canvas 2D only (`roundRect`, gradients, `Path2D`), no images — the same code runs in the 1080p export and the
  half-resolution landing demo.
- Brand colors come from `MODE_META[mode].color`. Keep a dark outline or shadow so vehicles read on snow, sea and desert.
- Effects belong in `drawMoving()` (they need the route), artwork in `vehicles.ts`.
- Deterministic: no `Math.random()`/time — effects derive from `u` (leg progress) and the path only.

## Add a new look

1. Add the id to `VEHICLE_STYLE_IDS` (zod schemas and the telemetry enum in `api/telemetry/route.ts` follow it —
   update the enum there).
2. Add a branch in `drawVehicle` and a label/hint in `VEHICLE_STYLES`.
3. Add its row to the `SIZE` table in `engine.ts#drawMoving`; decide which effects apply.
4. Update the `globetrotted_recap_exports` `vehicle_style` values in `ops/README.md`.

## Check it

```bash
AUTH_DEMO=1 npx next dev -p 3100 &
python3 scripts/qa/vehicle_styles.py      # one frame per look × mode → /tmp/globetrotted-qa/v_<look>_<mode>.jpg
```

Look at every frame: the vehicle must be clearly visible at phone size over land and sea, and not hide city labels
for long. Restart the dev server between runs.
