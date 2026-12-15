---
name: add-metric
description: Add or change an OpenTelemetry metric (counter/histogram) and surface it in the Grafana dashboard. Use when instrumenting a feature, server action, API route or browser event.
---

# Adding a metric

Metrics go app → OTLP/HTTP → collector on the NAS (Cloudflare Tunnel) → Prometheus → Grafana.

1. **Define the instrument** in `src/lib/telemetry.ts` inside `init()`:
   - counters: `c("area.thing", "Description", unit?)` → Prometheus `globetrotted_area_thing`
   - histograms: `h("area.thing.duration", "Description", "ms", [bucket bounds])` → `_bucket/_sum/_count`
   - add the key to the `Instruments` type.
2. **Record it**
   - server (actions, route handlers, auth callbacks): `count("key", n, attrs)` / `observe("key", v, attrs)`.
     These schedule a flush with `after()` — required on Vercel, don't bypass them.
   - route handlers: wrap with `instrumented("/api/route", handler)` for request count + latency.
   - browser: extend the zod union in `src/app/api/telemetry/route.ts` and send with the `track()` helper
     (see `recap-studio.tsx`). Validate every field; never accept free-form strings as labels.
3. **Label hygiene**: low-cardinality, enumerable values only (mode, status, format, country code). Never user ids,
   emails, city names or free text.
4. **Dashboard**: add a panel to `ops/grafana/dashboards/globetrotted.json` (datasource uid `prometheus`). Use
   `sum(increase(metric[$__range]))` for stats and `sum by (label) (rate(metric[$__rate_interval]))` for series —
   each Vercel instance reports its own series.
5. **Docs**: add a row to the table in `ops/README.md`.

## Test locally

In development every recording is printed: `docker compose logs -f app | grep '\[metric\]'`.
To test the real OTLP path instead:

Run a throwaway OTLP sink or the real collector (`cd ops && docker compose up otel-collector`), then:

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318 OTEL_EXPORTER_OTLP_HEADERS="authorization=Bearer <token>" TELEMETRY_EXPORTER=otlp npm run dev:demo
curl -s localhost:8889/metrics | grep globetrotted_
```
