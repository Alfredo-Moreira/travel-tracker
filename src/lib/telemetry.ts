import "server-only";
import { metrics, type Attributes, type Counter, type Histogram } from "@opentelemetry/api";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { MeterProvider, PeriodicExportingMetricReader } from "@opentelemetry/sdk-metrics";
import { after } from "next/server";

/**
 * OpenTelemetry metrics, pushed over OTLP/HTTP to the collector on the NAS (via Cloudflare Tunnel).
 *
 * Configure with the standard OTel env vars:
 *   OTEL_EXPORTER_OTLP_ENDPOINT=https://otel.example.com      (the exporter appends /v1/metrics)
 *   OTEL_EXPORTER_OTLP_HEADERS=authorization=Bearer <token>   (or CF-Access-Client-Id=...,CF-Access-Client-Secret=...)
 *
 * Where metrics go (TELEMETRY_EXPORTER overrides):
 *   - development (next dev, docker compose): "console" — every recording is logged as `[metric] ...`
 *   - production with an endpoint:           "otlp"
 *   - production without an endpoint:        "off"
 *
 * Vercel freezes functions between requests, so every recording schedules a flush with `after()`.
 * Each serverless instance reports its own cumulative series (labelled by service.instance.id);
 * Grafana sums across instances with sum(increase(...)) / sum(rate(...)). See ops/README.md.
 */

const PREFIX = "globetrotted";

type Instruments = {
  provider: MeterProvider | null;
  signIns: Counter;
  homeSet: Counter;
  tripsSaved: Counter;
  tripsDeleted: Counter;
  legs: Counter;
  distanceKm: Counter;
  citySearches: Counter;
  citySearchMs: Histogram;
  recapPreviews: Counter;
  recapExports: Counter;
  recapExportSeconds: Histogram;
  recapVideoSeconds: Histogram;
  clientErrors: Counter;
  apiRequests: Counter;
  apiLatencyMs: Histogram;
};

const g = globalThis as unknown as { __ttMetrics?: Instruments };

type Exporter = "console" | "otlp" | "off";
export function telemetryExporter(): Exporter {
  const forced = process.env.TELEMETRY_EXPORTER as Exporter | undefined;
  if (forced === "console" || forced === "otlp" || forced === "off") return forced;
  if (process.env.NODE_ENV !== "production") return "console";
  return process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_ENDPOINT ? "otlp" : "off";
}

/** Instruments that print each recording, for local development. */
function consoleMeter() {
  const fmt = (a?: Attributes) =>
    a && Object.keys(a).length ? " " + Object.entries(a).map(([k, v]) => `${k}=${v}`).join(" ") : "";
  const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
  return {
    createCounter: (name: string, o?: { unit?: string }) =>
      ({ add: (v: number, a?: Attributes) => console.log(`[metric] ${name} +${num(v)}${o?.unit ? " " + o.unit : ""}${fmt(a)}`) }) as unknown as Counter,
    createHistogram: (name: string, o?: { unit?: string }) =>
      ({ record: (v: number, a?: Attributes) => console.log(`[metric] ${name} = ${num(v)}${o?.unit ? " " + o.unit : ""}${fmt(a)}`) }) as unknown as Histogram,
  };
}

function init(): Instruments {
  const exporter = telemetryExporter();
  let provider: MeterProvider | null = null;
  if (exporter === "otlp") {
    provider = new MeterProvider({
      resource: resourceFromAttributes({
        "service.name": process.env.OTEL_SERVICE_NAME || "globetrotted-web",
        "service.instance.id": crypto.randomUUID(),
        "service.version": process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "dev",
        "deployment.environment": process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      }),
      readers: [
        new PeriodicExportingMetricReader({
          exporter: new OTLPMetricExporter(),
          exportIntervalMillis: 60_000,
        }),
      ],
    });
  }
  const meter = exporter === "console" ? consoleMeter() : (provider ?? metrics.getMeterProvider()).getMeter(PREFIX);
  const c = (name: string, description: string, unit?: string) =>
    meter.createCounter(`${PREFIX}.${name}`, { description, unit });
  const h = (name: string, description: string, unit: string, boundaries: number[]) =>
    meter.createHistogram(`${PREFIX}.${name}`, { description, unit, advice: { explicitBucketBoundaries: boundaries } });

  return {
    provider,
    signIns: c("auth.sign_ins", "Successful sign-ins"),
    homeSet: c("profile.home_set", "Home city set or changed"),
    tripsSaved: c("trips.saved", "Trips created or updated"),
    tripsDeleted: c("trips.deleted", "Trips deleted"),
    legs: c("legs.saved", "Legs saved, by transport mode"),
    distanceKm: c("distance.saved", "Distance logged in saved trips", "km"),
    citySearches: c("cities.searches", "City autocomplete searches"),
    citySearchMs: h("cities.search.duration", "City search latency", "ms", [1, 2, 5, 10, 20, 50, 100, 250]),
    recapPreviews: c("recap.previews", "Recap previews started in the browser"),
    recapExports: c("recap.exports", "Recap video exports, by status"),
    recapExportSeconds: h("recap.export.duration", "Time to encode a recap video in the browser", "s", [5, 10, 20, 30, 45, 60, 90, 120, 180, 300]),
    recapVideoSeconds: h("recap.video.length", "Length of exported recap videos", "s", [10, 20, 30, 45, 60, 90, 120, 180]),
    clientErrors: c("client.errors", "Errors reported by the browser"),
    apiRequests: c("api.requests", "API route requests"),
    apiLatencyMs: h("api.duration", "API route latency", "ms", [5, 10, 25, 50, 100, 250, 500, 1000, 2500]),
  };
}

export function m(): Instruments {
  return (g.__ttMetrics ??= init());
}

let flushScheduled = false;
/** Push pending metrics once the response is sent (safe to call many times per request). */
export function flushSoon() {
  const p = m().provider;
  if (!p || flushScheduled) return;
  flushScheduled = true;
  try {
    after(async () => {
      flushScheduled = false;
      await p.forceFlush().catch(() => undefined);
    });
  } catch {
    // Outside a request scope (e.g. build): flush in the background.
    flushScheduled = false;
    void p.forceFlush().catch(() => undefined);
  }
}

export function count(counter: keyof Instruments, value = 1, attrs?: Attributes) {
  const inst = m()[counter] as Counter;
  inst.add(value, attrs);
  flushSoon();
}

export function observe(hist: keyof Instruments, value: number, attrs?: Attributes) {
  const inst = m()[hist] as Histogram;
  inst.record(value, attrs);
  flushSoon();
}

/** Wrap a route handler to record request count + latency. */
export function instrumented<A extends unknown[]>(route: string, fn: (...a: A) => Promise<Response>) {
  return async (...a: A) => {
    const t0 = performance.now();
    let status = 500;
    try {
      const res = await fn(...a);
      status = res.status;
      return res;
    } finally {
      const attrs = { route, status: String(status) };
      m().apiRequests.add(1, attrs);
      m().apiLatencyMs.record(performance.now() - t0, attrs);
      flushSoon();
    }
  };
}
