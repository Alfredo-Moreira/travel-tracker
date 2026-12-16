import { legKm, samePlace } from "../geo";
import { yearStats, type YearStats } from "../stats";
import type { Leg, Mode, Place, Trip } from "../types";
import { add, angle, clamp, cross, easeInOut, lerp, norm, scale, slerp, smooth, spinLon, v3, type V3 } from "./math";

/**
 * Turns a year of trips into a deterministic timeline: what the camera does, where each vehicle is,
 * and which cards are on screen at time t. The engine only draws what `frameState(t)` returns.
 */

export type Cam = { tgt: V3; h: number };

export type PlannedLeg = {
  leg: Leg;
  tripIndex: number;
  km: number;
  /** Path in world space (above ground for flights) and its ground track. */
  path: V3[];
  ground: V3[];
  t0: number;
  t1: number;
  returning: boolean;
};

export type Stop = { place: Place; isHome: boolean; at: number; major: boolean };

type Seg =
  | { kind: "intro"; t0: number; t1: number }
  | { kind: "flyto"; t0: number; t1: number; to: Cam; tripIndex: number }
  | { kind: "leg"; t0: number; t1: number; legIndex: number }
  | { kind: "arrive"; t0: number; t1: number; place: Place; major: boolean; isHome: boolean }
  | { kind: "outro"; t0: number; t1: number; to: Cam };

export type Plan = {
  year: number;
  duration: number;
  home: Place;
  trips: { title: string; date: string | null; index: number }[];
  legs: PlannedLeg[];
  stops: Stop[];
  segs: Seg[];
  stats: YearStats;
  showTimeline: boolean;
  /** Countries that light up on arrival — only for legs that cross a border. */
  highlights: Highlight[];
};

/** A country glows from shortly before you arrive until shortly after you leave it. */
export type Highlight = { country: string; t0: number; t1: number };

function buildHighlights(legs: PlannedLeg[], duration: number): Highlight[] {
  const out: Highlight[] = [];
  legs.forEach((pl, i) => {
    if (pl.leg.from.country === pl.leg.to.country) return; // travel within a country: no highlight
    const next = legs[i + 1];
    const t0 = pl.t0 + (pl.t1 - pl.t0) * 0.7;
    const t1 = next ? next.t0 + Math.min(1.2, (next.t1 - next.t0) * 0.35) : Math.min(duration, pl.t1 + 2.5);
    out.push({ country: pl.leg.to.country, t0, t1: Math.max(t1, t0 + 1.5) });
  });
  return out;
}

/** The country to highlight at time t (strongest one wins) and how strongly, 0–1. */
export function highlightAt(plan: Plan, t: number): { country: string; alpha: number } | null {
  let best: { country: string; alpha: number } | null = null;
  for (const h of plan.highlights) {
    if (t < h.t0 || t > h.t1) continue;
    const a = smooth((t - h.t0) / 0.7) * (1 - smooth((t - (h.t1 - 0.8)) / 0.8));
    if (!best || a > best.alpha) best = { country: h.country, alpha: a };
  }
  return best && best.alpha > 0.001 ? best : null;
}

const H_FULL = 4.4; // whole globe, portrait
const H_NEAR = 0.26; // city close-up
const MAX_SECONDS = 88; // aim for ≤ 90 s; very busy years stretch toward the 3-minute Reels limit

function buildPath(leg: Leg): { path: V3[]; ground: V3[] } {
  const a = v3(leg.from.lat, leg.from.lon), b = v3(leg.to.lat, leg.to.lon);
  const d = angle(a, b);
  const n = Math.max(24, Math.min(400, Math.round(d * 260)));
  const pole = norm(cross(a, b));
  const bulge = leg.mode === "boat" ? Math.min(0.04, d * 0.15) : 0;
  const lift = leg.mode === "plane" ? Math.min(0.055, 0.004 + d * 0.11) : 0.0008;
  const path: V3[] = [], ground: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    let g = slerp(a, b, u);
    if (bulge) g = norm(add(g, scale(pole, bulge * Math.sin(Math.PI * u))));
    ground.push(g);
    path.push(scale(g, 1 + lift * Math.sin(Math.PI * u) + 0.0008));
  }
  return { path, ground };
}

export function pointAt(pts: V3[], u: number): V3 {
  const f = clamp(u) * (pts.length - 1);
  const i = Math.min(Math.floor(f), pts.length - 2);
  const r = f - i;
  return add(scale(pts[i], 1 - r), scale(pts[i + 1], r));
}

const HUB_MODES: Mode[] = ["car", "train"];

export function buildPlan(opts: { year: number; trips: Trip[]; home: Place; showTimeline: boolean }): Plan {
  const { year, home, showTimeline } = opts;
  const trips = showTimeline
    ? [...opts.trips].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || a.position - b.position)
    : [...opts.trips].sort((a, b) => a.position - b.position);

  // 1) raw durations
  type Draft = { kind: Seg["kind"]; dur: number; data: Record<string, unknown> };
  const drafts: Draft[] = [{ kind: "intro", dur: 2.6, data: {} }];
  const legs: Omit<PlannedLeg, "t0" | "t1">[] = [];
  trips.forEach((trip, ti) => {
    drafts.push({ kind: "flyto", dur: 0, data: { tripIndex: ti } });
    const all = [...trip.outbound, ...trip.inbound];
    all.forEach((leg, li) => {
      const km = legKm(leg);
      const { path, ground } = buildPath(leg);
      const d = km / 6371;
      // the way home is familiar ground: play it quicker than the way out
      const dur = clamp(1.5 + 0.85 * Math.log2(1 + d / 0.02), 1.8, 5.2) * (li >= trip.outbound.length ? 0.7 : 1);
      legs.push({ leg, tripIndex: ti, km, path, ground, returning: li >= trip.outbound.length });
      drafts.push({ kind: "leg", dur, data: { legIndex: legs.length - 1 } });
      const next = all[li + 1];
      const isHome = samePlace(leg.to, home);
      const hub = !!next && next.mode === "plane" && HUB_MODES.includes(leg.mode);
      const major = !isHome && !hub && li < trip.outbound.length;
      drafts.push({ kind: "arrive", dur: major ? 1.3 : isHome ? 0.5 : 0.35, data: { place: leg.to, major, isHome } });
    });
  });
  drafts.push({ kind: "outro", dur: 5.2, data: {} });

  // 2) compress long years so the video stays postable
  const fixed = drafts.filter((d) => d.kind === "intro" || d.kind === "outro").reduce((s, d) => s + d.dur, 0);
  const flytoCount = drafts.filter((d) => d.kind === "flyto").length;
  const flexible = drafts.filter((d) => d.kind === "leg" || d.kind === "arrive").reduce((s, d) => s + d.dur, 0) + flytoCount * 2.2;
  const factor = clamp((MAX_SECONDS - fixed) / Math.max(1, flexible), 0.3, 1);

  // 3) lay out the timeline + camera keyframes
  const segs: Seg[] = [];
  const stops: Stop[] = [{ place: home, isHome: true, at: 1.2, major: false }];
  let t = 0;
  let cam: Cam = { tgt: v3(home.lat, home.lon), h: H_FULL };
  for (const d of drafts) {
    if (d.kind === "intro") {
      segs.push({ kind: "intro", t0: t, t1: t + d.dur });
      t += d.dur;
    } else if (d.kind === "flyto") {
      const ti = d.data.tripIndex as number;
      const first = legs.find((l) => l.tripIndex === ti)!;
      const to: Cam = { tgt: v3(first.leg.from.lat, first.leg.from.lon), h: legStartH(first) };
      const dist = angle(cam.tgt, to.tgt);
      const dur = clamp(1.1 + dist * 1.4 + (ti === 0 ? 0.9 : 0), 1.1, 3.2) * (ti === 0 ? 1 : factor);
      segs.push({ kind: "flyto", t0: t, t1: t + dur, to, tripIndex: ti });
      cam = to;
      t += dur;
    } else if (d.kind === "leg") {
      const li = d.data.legIndex as number;
      const dur = d.dur * factor;
      segs.push({ kind: "leg", t0: t, t1: t + dur, legIndex: li });
      (legs[li] as PlannedLeg).t0 = t;
      (legs[li] as PlannedLeg).t1 = t + dur;
      cam = { tgt: v3(legs[li].leg.to.lat, legs[li].leg.to.lon), h: legEndH(legs[li]) };
      t += dur;
    } else if (d.kind === "arrive") {
      const dur = d.dur * factor;
      const place = d.data.place as Place;
      segs.push({ kind: "arrive", t0: t, t1: t + dur, place, major: d.data.major as boolean, isHome: d.data.isHome as boolean });
      if (!stops.some((s) => samePlace(s.place, place))) stops.push({ place, isHome: false, at: t - 0.25, major: d.data.major as boolean });
      else if (d.data.major) {
        const s = stops.find((s) => samePlace(s.place, place))!;
        s.major = true;
      }
      t += dur;
    } else {
      segs.push({ kind: "outro", t0: t, t1: t + d.dur, to: outroCam(home, stops.map((s) => s.place)) });
      t += d.dur;
    }
  }

  return {
    year, duration: t, home, legs: legs as PlannedLeg[], stops, segs, showTimeline,
    highlights: buildHighlights(legs as PlannedLeg[], t),
    stats: yearStats(trips, home),
    trips: trips.map((tr, i) => ({ index: i, date: tr.date, title: tr.outbound.at(-1)?.to.name ?? "Trip" })),
  };
}

function legStartH(l: Omit<PlannedLeg, "t0" | "t1">) {
  const d = l.km / 6371;
  return d < 0.16 ? clamp(Math.max(H_NEAR, d * 2.6), H_NEAR, 0.6) : H_NEAR;
}
function legEndH(l: Omit<PlannedLeg, "t0" | "t1">) {
  return legStartH(l);
}

/** Camera that frames every place of the year. */
function outroCam(home: Place, places: Place[]): Cam {
  const vs = places.map((p) => v3(p.lat, p.lon));
  let c = vs.reduce((s, v) => add(s, v), [0, 0, 0] as V3);
  c = Math.hypot(...c) < 1e-3 ? v3(home.lat, home.lon) : norm(c);
  const spread = Math.max(...vs.map((v) => angle(c, v)));
  // move the centre a bit north so the stats card at the bottom covers less
  return { tgt: c, h: clamp(0.35 + spread * 3.4, 0.9, H_FULL + 0.6) };
}

// ---------------------------------------------------------------- per-frame state

function camLerp(a: Cam, b: Cam, u: number, bump = 0): Cam {
  const e = easeInOut(u);
  const lh = lerp(Math.log(a.h), Math.log(b.h), e) + bump * Math.sin(Math.PI * e);
  return { tgt: slerp(a.tgt, b.tgt, e), h: Math.exp(lh) };
}

export type FrameState = {
  cam: Cam;
  seg: Seg;
  segU: number;
  activeLeg: { pl: PlannedLeg; u: number } | null;
  distanceKm: number;
};

export function frameState(plan: Plan, t: number): FrameState {
  const segs = plan.segs;
  let i = segs.findIndex((s) => t < s.t1);
  if (i < 0) i = segs.length - 1;
  const seg = segs[i];
  const segU = clamp((t - seg.t0) / Math.max(1e-6, seg.t1 - seg.t0));

  // Camera state at the start of this segment = end of previous segments
  const startCam = (k: number): Cam => {
    for (let j = k - 1; j >= 0; j--) {
      const s = segs[j];
      if (s.kind === "flyto" || s.kind === "outro") return s.to;
      if (s.kind === "leg") {
        const pl = plan.legs[s.legIndex];
        return { tgt: v3(pl.leg.to.lat, pl.leg.to.lon), h: legEndH(pl) };
      }
      if (s.kind === "intro") return introCam(plan, 1);
    }
    return introCam(plan, 0);
  };

  let cam: Cam;
  let activeLeg: FrameState["activeLeg"] = null;
  switch (seg.kind) {
    case "intro":
      cam = introCam(plan, segU);
      break;
    case "flyto": {
      const a = startCam(i);
      const dist = angle(a.tgt, seg.to.tgt);
      const bump = dist > 0.25 ? Math.log(clamp(dist * 1.3, 1, 3)) * 0.9 : 0;
      cam = camLerp(a, seg.to, segU, a.h > 2 ? 0 : bump);
      break;
    }
    case "leg": {
      const pl = plan.legs[seg.legIndex];
      const u = easeInOut(segU);
      activeLeg = { pl, u };
      const a = startCam(i);
      const end: Cam = { tgt: v3(pl.leg.to.lat, pl.leg.to.lon), h: legEndH(pl) };
      const d = pl.km / 6371;
      const g = norm(pointAt(pl.ground, u));
      if (d < 0.16) {
        // short hop: keep both ends framed, drift toward the destination
        const mid = slerp(a.tgt, end.tgt, smooth(segU));
        cam = { tgt: slerp(mid, g, 0.35), h: Math.exp(lerp(Math.log(a.h), Math.log(end.h), smooth(segU))) };
      } else {
        const peak = clamp(d * 1.05, 0.55, 2.3);
        const base = lerp(Math.log(a.h), Math.log(end.h), u);
        const bump = Math.max(0, Math.log(peak) - base) * Math.sin(Math.PI * u);
        const follow = smooth(Math.min(1, u * 5)) * (1 - smooth((u - 0.85) / 0.15));
        const toward = u < 0.5 ? a.tgt : end.tgt;
        cam = { tgt: slerp(toward, g, follow), h: Math.exp(base + bump) };
        if (u >= 0.5) cam.tgt = slerp(g, end.tgt, smooth((u - 0.85) / 0.15));
      }
      break;
    }
    case "arrive": {
      const a = startCam(i);
      cam = { tgt: a.tgt, h: a.h * (1 - 0.06 * smooth(segU)) };
      break;
    }
    case "outro":
      cam = camLerp(startCam(i), seg.to, Math.min(1, segU / 0.55));
      break;
  }

  let distanceKm = 0;
  for (const pl of plan.legs) {
    if (t >= pl.t1) distanceKm += pl.km;
    else if (t > pl.t0) distanceKm += pl.km * easeInOut((t - pl.t0) / (pl.t1 - pl.t0));
  }
  return { cam, seg, segU, activeLeg, distanceKm };
}

function introCam(plan: Plan, u: number): Cam {
  const h = v3(plan.home.lat - 12, plan.home.lon);
  return { tgt: norm(spinLon(h, 50 - 50 * smooth(u))), h: H_FULL };
}

export const PLAN_CONST = { H_FULL, H_NEAR };
