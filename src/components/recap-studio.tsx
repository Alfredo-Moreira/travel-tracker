"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { setYearSettingsAction } from "@/app/actions";
import { inter, poppins } from "@/app/fonts";
import { RecapEngine } from "@/lib/recap/engine";
import { exportVideo, type ExportResult } from "@/lib/recap/export";
import { buildPlan } from "@/lib/recap/plan";
import { drawVehicle, VEHICLE_STYLES } from "@/lib/recap/vehicles";
import type { CarColor, Mode, Place, Trip, Units, VehicleStyle, VideoFormat, YearSettings } from "@/lib/types";
import { CalendarIcon, DownloadIcon, PlayIcon, ShareIcon } from "./icons";

const track = (body: Record<string, unknown>) =>
  fetch("/api/telemetry", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: true }).catch(() => undefined);

type Phase = "loading" | "ready" | "playing" | "exporting" | "done" | "error";

export function RecapStudio({
  year, trips, home, units, settings, carColor,
}: { year: number; trips: Trip[]; home: Place; units: Units; settings: YearSettings; carColor: CarColor }) {
  const [format, setFormat] = useState<VideoFormat>(settings.format);
  const [showTimeline, setShowTimeline] = useState(settings.showTimeline);
  const [vehicleStyle, setVehicleStyle] = useState<VehicleStyle>(settings.vehicleStyle);
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<(ExportResult & { url: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startSave] = useTransition();
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<RecapEngine | null>(null);
  const rafRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const hasDates = trips.some((t) => t.date);
  const plan = useMemo(() => buildPlan({ year, trips, home, showTimeline }), [year, trips, home, showTimeline]);

  // (Re)build the engine when the plan or format changes
  useEffect(() => {
    let cancelled = false;
    const engine = new RecapEngine(plan, {
      format, units, vehicleStyle, carColor,
      fonts: { display: poppins.style.fontFamily, body: inter.style.fontFamily },
    });
    engine.canvas.className = "h-full w-full object-contain";
    engine
      .load()
      .then(() => {
        if (cancelled) return;
        engineRef.current = engine;
        if (process.env.NODE_ENV !== "production") (window as unknown as { __recap?: RecapEngine }).__recap = engine;
        hostRef.current?.replaceChildren(engine.canvas);
        engine.renderFrame(previewTime(plan));
        setPhase("ready");
      })
      .catch((e) => {
        console.error(e);
        track({ event: "client_error", area: "recap" });
        if (!cancelled) {
          setError("Your browser couldn’t start the 3D globe. Try Chrome or Safari, and make sure hardware acceleration is on.");
          setPhase("error");
        }
      });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      abortRef.current?.abort();
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- style changes are applied in place (pickStyle)
  }, [plan, format, units]);

  const saveSettings = (next: Partial<YearSettings>) => {
    // the engine is rebuilt for the new plan/format
    setPhase("loading");
    setResult((r) => {
      if (r) URL.revokeObjectURL(r.url);
      return null;
    });
    startSave(() => setYearSettingsAction({ year, showTimeline, format, vehicleStyle, ...next }));
  };

  // Changing the look doesn't need a new engine: redraw the current preview frame.
  const pickStyle = (v: VehicleStyle) => {
    if (v === vehicleStyle) return;
    setVehicleStyle(v);
    const engine = engineRef.current;
    if (engine) {
      engine.setVehicleStyle(v);
      if (phase !== "playing") engine.renderFrame(previewTime(plan));
    }
    startSave(() => setYearSettingsAction({ year, showTimeline, format, vehicleStyle: v }));
  };

  const play = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    cancelAnimationFrame(rafRef.current);
    setPhase("playing");
    track({ event: "recap_preview", format });
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      engine.renderFrame(Math.min(t, engine.duration));
      if (t < engine.duration) rafRef.current = requestAnimationFrame(tick);
      else setPhase("ready");
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [format]);

  const doExport = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    cancelAnimationFrame(rafRef.current);
    setPhase("exporting");
    setProgress(0);
    const ac = new AbortController();
    abortRef.current = ac;
    let method: "webcodecs" | "mediarecorder" = typeof VideoEncoder !== "undefined" ? "webcodecs" : "mediarecorder";
    try {
      const r = await exportVideo(engine, setProgress, ac.signal);
      method = r.method;
      setResult({ ...r, url: URL.createObjectURL(r.blob) });
      setPhase("done");
      track({ event: "recap_export", status: "success", format, method: r.method, vehicleStyle, encodeSeconds: r.seconds, videoSeconds: engine.duration, legs: plan.legs.length });
    } catch (e) {
      const cancelled = (e as Error).name === "AbortError";
      track({ event: "recap_export", status: cancelled ? "cancelled" : "failed", format, method, vehicleStyle });
      if (!cancelled) {
        console.error(e);
        setError("Export failed on this device. Try again, or switch to Chrome on desktop.");
      }
      setPhase(cancelled ? "ready" : "error");
    }
  };

  const fileName = `globetrotted-${year}-${format}.${result?.ext ?? "mp4"}`;
  const share = async () => {
    if (!result) return;
    const file = new File([result.blob], fileName, { type: result.blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `My ${year} in travel` }).catch(() => undefined);
    } else {
      const a = document.createElement("a");
      a.href = result.url;
      a.download = fileName;
      a.click();
    }
  };

  const busy = phase === "exporting" || phase === "loading";
  const mins = Math.floor(plan.duration / 60), secs = Math.round(plan.duration % 60);

  return (
    <div className="space-y-5">
      {/* format + timeline */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-ink p-1" role="radiogroup" aria-label="Video format">
        {(["portrait", "landscape"] as const).map((f) => (
          <button
            key={f}
            role="radio"
            aria-checked={format === f}
            disabled={busy}
            onClick={() => f !== format && (setFormat(f), saveSettings({ format: f }))}
            className={`flex h-14 items-center justify-center gap-2.5 rounded-xl ${format === f ? "bg-ink-3 text-white" : "text-mist"}`}
          >
            <span className={`inline-block shrink-0 rounded-[3px] border-2 border-current ${f === "portrait" ? "h-4 w-2.5" : "h-2.5 w-4"}`} />
            <span className="text-left leading-tight">
              <span className="block text-sm font-semibold">{f === "portrait" ? "Portrait" : "Landscape"}</span>
              <span className="block text-[11px] opacity-70">{f === "portrait" ? "Reels · TikTok" : "YouTube · TV"}</span>
            </span>
          </button>
        ))}
      </div>

      <label className="flex items-center justify-between rounded-2xl border border-line bg-ink px-4 py-3">
        <span className="flex items-center gap-3">
          <CalendarIcon className="text-mist" />
          <span>
            <span className="block text-sm font-semibold text-white">Show timeline</span>
            <span className="block text-xs text-mist">
              {hasDates ? "Order trips by date and show dates in the video" : "Add dates to your trips to use the timeline"}
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          className="peer sr-only"
          checked={showTimeline}
          disabled={busy || !hasDates}
          onChange={(e) => (setShowTimeline(e.target.checked), saveSettings({ showTimeline: e.target.checked }))}
        />
        <span className="relative h-7 w-12 rounded-full bg-ink-3 transition peer-checked:bg-amber peer-disabled:opacity-40 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-fog">Vehicle look</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-2">
          {VEHICLE_STYLES.map((v) => (
            <button
              key={v.id}
              role="radio"
              aria-checked={vehicleStyle === v.id}
              disabled={phase === "exporting"}
              onClick={() => pickStyle(v.id)}
              className={`flex flex-col items-center gap-1 rounded-2xl border p-2 pb-3 ${vehicleStyle === v.id ? "border-amber bg-amber/10" : "border-line bg-ink"}`}
            >
              <StylePreview style={v.id} carColor={carColor} />
              <span className={`text-sm font-semibold ${vehicleStyle === v.id ? "text-white" : "text-fog"}`}>{v.label}</span>
              <span className="text-[10px] leading-tight text-mist">{v.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* preview */}
      <div
        className={`relative mx-auto overflow-hidden rounded-[1.5rem] border border-line bg-black ${phase === "done" ? "hidden" : ""} ${format === "portrait" ? "aspect-[9/16] w-full max-w-[340px]" : "aspect-video w-full"}`}
      >
        <div ref={hostRef} className="absolute inset-0" />
        {phase === "loading" && (
          <div className="absolute inset-0 grid place-items-center text-sm text-mist">
            <span className="flex items-center gap-2">
              <span className="size-4 animate-spin rounded-full border-2 border-mist border-t-transparent" /> Loading the globe…
            </span>
          </div>
        )}
        {phase === "ready" && (
          <button onClick={play} className="absolute inset-0 grid place-items-center bg-black/25" aria-label="Play preview">
            <span className="grid size-16 place-items-center rounded-full bg-white/90 text-night shadow-xl">
              <PlayIcon size={28} />
            </span>
          </button>
        )}
        {phase === "exporting" && (
          <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-night/85 p-3 backdrop-blur">
            <div className="mb-2 flex justify-between text-xs text-fog">
              <span>Rendering on your device…</span>
              <span>{Math.round(progress * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ink-3">
              <div className="h-full rounded-full bg-amber transition-[width]" style={{ width: `${progress * 100}%` }} />
            </div>
          </div>
        )}
      </div>
      <p className="text-center text-xs text-mist">
        {plan.trips.length} {plan.trips.length === 1 ? "trip" : "trips"} · {plan.legs.length} legs · {mins ? `${mins}m ` : ""}
        {secs}s video
      </p>

      {error && <p className="rounded-2xl border border-coral/40 bg-coral/10 p-3 text-sm text-coral">{error}</p>}

      {phase === "done" && result ? (
        <div className="space-y-3">
          <video src={result.url} controls playsInline className="mx-auto max-h-[60vh] rounded-2xl border border-line" />
          <div className="grid grid-cols-2 gap-3">
            <button onClick={share} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-amber font-semibold text-night">
              <ShareIcon /> Share
            </button>
            <a href={result.url} download={fileName} className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-line bg-ink font-semibold text-white">
              <DownloadIcon /> Save video
            </a>
          </div>
          <p className="text-center text-sm text-mist">
            Enjoyed your recap?{" "}
            <a href="/support-the-engineer" className="font-semibold text-amber underline-offset-4 hover:underline">
              Support the engineer
            </a>
          </p>
          <button
            onClick={() => {
              engineRef.current?.renderFrame(previewTime(plan));
              setPhase("ready");
            }}
            className="w-full text-sm text-mist underline underline-offset-4">
            Back to preview
          </button>
        </div>
      ) : phase === "exporting" ? (
        <button onClick={() => abortRef.current?.abort()} className="h-14 w-full rounded-2xl border border-line font-semibold text-fog">
          Cancel
        </button>
      ) : (
        <button
          disabled={busy || phase === "error"}
          onClick={doExport}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber font-semibold text-night shadow-[var(--shadow-glow)] disabled:opacity-40"
        >
          <DownloadIcon /> Create my video
        </button>
      )}
      <p className="text-center text-[11px] leading-relaxed text-mist">
        Rendered privately on your device — nothing is uploaded. Keep this tab open while it renders.
      </p>
    </div>
  );
}

/** A frame about 40% in: usually mid-flight, so the vehicle style is visible. */
function previewTime(plan: ReturnType<typeof buildPlan>) {
  const flight = plan.legs.find((l) => l.leg.mode === "plane") ?? plan.legs[0];
  return flight ? flight.t0 + (flight.t1 - flight.t0) * 0.42 : Math.min(plan.duration * 0.42, 12);
}

const PREVIEW_MODES: Mode[] = ["plane", "car", "train", "boat"];
function StylePreview({ style, carColor }: { style: VehicleStyle; carColor: CarColor }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = 104 * dpr;
    c.height = 64 * dpr;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "#1d4f7a");
    g.addColorStop(1, "#2f5d3a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 104, 64);
    PREVIEW_MODES.forEach((m, i) => {
      const x = i % 2 === 0 ? 27 : 77, y = i < 2 ? 18 : 46;
      drawVehicle(ctx, style, m, x, y, -0.35, m === "plane" ? 34 : 26, carColor);
    });
  }, [style, carColor]);
  return <canvas ref={ref} className="h-16 w-[104px] rounded-xl" aria-hidden />;
}
