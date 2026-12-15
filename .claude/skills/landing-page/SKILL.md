---
name: landing-page
description: Work on the public landing page — the live demo globe with sample trips, the animated plane/car/train/boat strip, the rotating site-wide stats, copy and sign-in. Use for any change to src/app/page.tsx or src/components/landing/.
---

# Landing page

`src/app/page.tsx` (server component; signed-in users are redirected to `/app`). Sections, top to bottom:

1. **Headline + `HeroGlobe`** (`components/landing/hero-globe.tsx`) — plays a sample year on the real `RecapEngine`
   at `scale: 0.5` with the 4k texture, then picks another sample, forever. The three samples live in
   `src/lib/recap/demo-trips.ts` (`DEMOS`, `pickDemo`). The engine is imported dynamically inside the effect so three.js
   never ships in the landing page's first load. Poster `/brand/hero.jpg` shows until the first frame; it stays for
   `prefers-reduced-motion` or if WebGL fails. Rendering pauses off-screen and in hidden tabs.
2. **Sign-in** — Google, plus the local demo button when `AUTH_DEMO=1` (never in production).
3. **`TransportParade`** (`components/landing/transport-parade.tsx`) — side-view SVG scene animated with SMIL
   (`animateMotion` for the plane on `#tp-flight`, `animateTransform` for train/car/ferry/waves). No JS needed to run;
   the client wrapper only pauses it for reduced motion.
4. **`StatsTicker`** (`components/landing/stats-ticker.tsx`) — one big number at a time (2.8 s), tap to advance, dots.
   Items come from `tickerItems()` in `page.tsx`, built from `store().getTotals()` (`site_totals` in Mongo:
   travelers, trips, km, countries, videos and `byMode.{plane,car,train,boat}.{legs,km}`), zeros skipped. Hidden when
   there are no travelers yet.
5. How-it-works tiles, the privacy line and the footer link to **Support the engineer**.

## Support the engineer (`/support-the-engineer`)

Static page modelled on the Badiu Games "Support the creator" page (numbered ways to help, what support pays for,
what never changes). Facts and links live in `src/lib/creator.ts` (keep in step with the badiugames repo's
`src/data/site.ts` founder entry). The photo shows when `public/brand/creator.jpg` exists (initials otherwise);
coffee links show only when `creator.tips` is filled. Also linked from Profile and the recap "video ready" screen.
Don't link domains that aren't live yet.

## Rules

- Mobile first: everything inside `max-w-md`; check at 390×844.
- Animations must respect `prefers-reduced-motion` and stop when not visible.
- Keep the landing page's first load light: no static import of `three`, the engine, or `cities.json`.
- New sample trip: add to `DEMOS` (real GeoNames coordinates, a `caption`, ends back home); the unit test
  `landing demo trips build finite, short plans` must pass (10–45 s each).
- New stat: add the counter to `site_totals` (see the `data-model` skill: both stores + `bumpTotals` deltas in
  `actions.ts`), then an entry in `tickerItems()`.

## Check it

```bash
AUTH_DEMO=1 npx next dev -p 3100 &
python3 scripts/qa/landing.py      # hero frames, the parade at 3 moments, and the ticker after seeding trips
```
