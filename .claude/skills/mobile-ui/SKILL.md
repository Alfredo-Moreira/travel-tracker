---
name: mobile-ui
description: Build or restyle screens and components in the Globetrotted brand, mobile-first. Use for any new page, form, card, sheet or navigation change.
---

# Mobile-first UI in the Globetrotted brand

## Layout

- App shell: `src/app/(app)/layout.tsx` — `max-w-md` column, starfield background, fixed `BottomNav`
  (Trips · Recap · Profile). Full-screen flows (trip builder, onboarding) hide the nav.
- Pad screens `px-5`; use `safe-top` / `safe-bottom` utilities for notches and home indicators.
- Sticky bottom action bar for the primary action of a flow (see `trip-builder.tsx`).
- Touch targets ≥ 44 px: buttons `h-12`/`h-14`, icon buttons `size-9`/`size-10`. Inputs use `text-[16px]` (no iOS zoom).

## Tokens (`src/app/globals.css`)

| Token | Use |
|---|---|
| `bg-night` | page background |
| `bg-ink` / `bg-ink-2` / `bg-ink-3` | cards, inputs, selected states |
| `border-line` | 1px borders |
| `text-white` / `text-fog` / `text-mist` | headings / body / secondary |
| `text-amber` / `bg-amber` | primary action, flights, brand accent |
| `cyan` · `violet` · `mint` · `coral` | car/home · train · boat · destinations/errors |
| `font-display` | Poppins Bold for headings and numbers |
| `rounded-2xl`, `rounded-[var(--radius-card)]` | controls, cards |

Transport colors come from `MODE_META` in `src/lib/geo.ts` — use them instead of hardcoding.

## Components

`CityPicker` (autocomplete), `HomeForm`, `UnitsToggle`, `TripCard`, `TripBuilder`, `RecapStudio`, `Wordmark`/`Logo`,
icons in `components/icons.tsx` (`ModeIcon` for transport). Server components by default; add `"use client"` only for
interaction, and call server actions inside `useTransition`.

## Check it

`python3 scripts/qa/smoke.py` (390×844 viewport) → screenshots in `/tmp/globetrotted-qa`. Look at them before shipping.
