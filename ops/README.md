# Metrics on the NAS

```
Vercel (globetrotted-web) ──OTLP/HTTP + Bearer token──▶ Cloudflare Tunnel ──▶ otel-collector:4318
                                                                              │ prometheus exporter :8889
                                                                    Prometheus ◀┘  (scrape every 30 s)
                                                                         │
                                                                      Grafana :3000  → "Globetrotted" dashboard
```

## Setup

```bash
cd ops
cp .env.example .env            # set OTEL_INGEST_TOKEN (openssl rand -hex 32) and GRAFANA_ADMIN_PASSWORD
docker compose up -d
```

Point a Cloudflare Tunnel public hostname (e.g. `otel.example.com`) at `http://otel-collector:4318`
(or `http://<nas-ip>:4318`). Only expose the collector — Prometheus and Grafana stay on your LAN.

In Vercel set:

```
OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.example.com
OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer <OTEL_INGEST_TOKEN>
```

If you protect the hostname with Cloudflare Access, add a service token and send it too:
`OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer <token>,CF-Access-Client-Id=<id>,CF-Access-Client-Secret=<secret>`.

Check the pipe: `curl -s localhost:8889/metrics | grep globetrotted_` on the NAS after using the app.

## Already have Prometheus / Grafana?

Use just the `otel-collector` service, add `otel-collector:8889` to your Prometheus scrape config with
`honor_labels: true`, and import `grafana/dashboards/globetrotted.json` (datasource uid `prometheus`).

## How the numbers work

- Every Vercel instance pushes its own cumulative counters (label `instance` = `service.instance.id`),
  so panels use `sum(increase(...))` / `sum(rate(...))`. Series of instances that stop reporting expire after 30 min.
- Names are dot-separated in code and underscore-separated in Prometheus (`add_metric_suffixes: false`):
  `globetrotted.trips.saved` → `globetrotted_trips_saved`; histograms add `_bucket` / `_sum` / `_count`.
- The video is rendered in the browser, so export metrics arrive through `POST /api/telemetry`.

| Metric | Labels |
|---|---|
| `globetrotted_auth_sign_ins` | `provider`, `new_user` |
| `globetrotted_profile_home_set` | `first_time`, `country` |
| `globetrotted_trips_saved` | `kind` (create/update), `return_mode` (same/different/none) |
| `globetrotted_trips_deleted` | |
| `globetrotted_legs_saved` | `mode` (plane/car/train/boat) |
| `globetrotted_distance_saved` (km) | |
| `globetrotted_cities_searches` | `has_results` |
| `globetrotted_cities_search_duration` (ms histogram) | |
| `globetrotted_recap_previews` | `format` |
| `globetrotted_recap_exports` | `status` (success/failed/cancelled), `format`, `method` (webcodecs/mediarecorder), `vehicle_style` (realistic/minimal/classic) |
| `globetrotted_recap_export_duration` (s histogram) | `format`, `method` |
| `globetrotted_recap_video_length` (s histogram) | `format` |
| `globetrotted_client_errors` | `area` |
| `globetrotted_api_requests` / `globetrotted_api_duration` (ms) | `route`, `status` |

Product totals for the website itself (travelers, trips, distance, countries, videos) live in MongoDB
(`site_totals`), not in Prometheus — they are shown on the landing page.
