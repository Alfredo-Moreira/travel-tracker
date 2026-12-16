/**
 * Top-down vehicles for the recap video, in three looks. Every drawing points along +x and is sized so
 * that `size` ≈ the vehicle's length in pixels. Trails (contrails, wakes, train cars) are drawn by the
 * engine from the route itself; see engine.ts → drawVehicle.
 */
import { MODE_META } from "../geo";
import type { CarColor, Mode, VehicleStyle } from "../types";

/** Paint for each car color: [highlight, body, shadow, glass]. Light cars get darker glass for contrast. */
export const CAR_PAINT: Record<CarColor, { label: string; paint: [string, string, string]; glass: string }> = {
  white: { label: "White", paint: ["#ffffff", "#eef0f4", "#b7bdc9"], glass: "#1a2236" },
  black: { label: "Black", paint: ["#5a606c", "#23262e", "#08090c"], glass: "#4a5a78" },
  silver: { label: "Silver", paint: ["#f4f6f9", "#c9ced6", "#858d9b"], glass: "#1a2236" },
  gray: { label: "Gray", paint: ["#a3a8b0", "#6e737c", "#3c4048"], glass: "#161c2c" },
  blue: { label: "Blue", paint: ["#6b98f2", "#2a5bd7", "#16348a"], glass: "#141b2c" },
  red: { label: "Red", paint: ["#ff6b74", "#e8323f", "#a8161f"], glass: "#1a2236" },
  green: { label: "Green", paint: ["#5c9a72", "#2e6142", "#173826"], glass: "#141b2c" },
  beige: { label: "Beige", paint: ["#f1e6cc", "#d3c29b", "#9b8862"], glass: "#1a2236" },
};

type C = CanvasRenderingContext2D;

export const VEHICLE_STYLES: { id: VehicleStyle; label: string; hint: string }[] = [
  { id: "realistic", label: "Realistic", hint: "Shaded aircraft, contrails, wakes" },
  { id: "minimal", label: "Minimal", hint: "Clean badges" },
  { id: "classic", label: "Classic", hint: "Flat icons" },
];

export function drawVehicle(
  ctx: C, style: VehicleStyle, mode: Mode, x: number, y: number, angle: number, size: number, carColor: CarColor = "red",
) {
  ctx.save();
  ctx.translate(x, y);
  if (style === "minimal") {
    badge(ctx, mode, angle, size);
  } else {
    ctx.rotate(angle);
    const s = size / 30;
    ctx.scale(s, s);
    if (style === "realistic") realistic(ctx, mode, carColor);
    else classic(ctx, mode, carColor);
  }
  ctx.restore();
}

/** Soft shadow of the aircraft on the ground (all styles). */
export function planeShadow(ctx: C, x: number, y: number, angle: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size / 30, size / 30);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = "#000";
  airlinerPath(ctx);
  ctx.fill();
  ctx.restore();
}

/** One train car (realistic style) — the engine places several along the track. */
export function trainCar(ctx: C, x: number, y: number, angle: number, size: number, loco: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = size / 30;
  ctx.scale(s, s);
  const L = 15, W = 4.6;
  ctx.fillStyle = "rgba(0,0,0,.45)";
  rr(ctx, -L + 1, -W + 1.2, 2 * L, 2 * W, 2.6);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -W, 0, W);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#e9e6f7");
  g.addColorStop(1, "#b9b3d6");
  ctx.fillStyle = g;
  ctx.beginPath();
  if (loco) {
    ctx.moveTo(-L, -W);
    ctx.lineTo(L - 6, -W);
    ctx.quadraticCurveTo(L + 1, -W + 0.5, L + 1, 0);
    ctx.quadraticCurveTo(L + 1, W - 0.5, L - 6, W);
    ctx.lineTo(-L, W);
    ctx.closePath();
  } else rr(ctx, -L, -W, 2 * L, 2 * W, 2.2);
  ctx.fill();
  ctx.fillStyle = MODE_META.train.color;
  ctx.fillRect(-L, -0.9, loco ? 2 * L - 2 : 2 * L, 1.8);
  ctx.fillStyle = "rgba(40,36,70,.35)";
  for (let i = -L + 4; i < L - 3; i += 6) {
    ctx.fillRect(i, -W + 1.1, 2.6, 1.2);
    ctx.fillRect(i, W - 2.3, 2.6, 1.2);
  }
  if (loco) {
    ctx.fillStyle = "#1b2238";
    ctx.beginPath();
    ctx.moveTo(L - 4.5, -W + 1);
    ctx.quadraticCurveTo(L - 0.2, -W + 1.5, L - 0.2, 0);
    ctx.quadraticCurveTo(L - 0.2, W - 1.5, L - 4.5, W - 1);
    ctx.closePath();
    ctx.fill();
    glow(ctx, L + 2, 0, 9, "rgba(255,244,200,.55)");
  }
  ctx.restore();
}

// ------------------------------------------------------------------ realistic

function realistic(ctx: C, mode: Mode, carColor: CarColor) {
  if (mode === "plane") return airliner(ctx);
  if (mode === "car") return car(ctx, CAR_PAINT[carColor]);
  if (mode === "train") return trainCar(ctx, 0, 0, 0, 30, true);
  return ferry(ctx);
}

function airlinerPath(ctx: C) {
  ctx.beginPath();
  // fuselage
  ctx.moveTo(17, 0);
  ctx.bezierCurveTo(17, -2.2, 14, -2.4, 11, -2.4);
  ctx.lineTo(3.5, -2.4);
  // left wing (swept)
  ctx.lineTo(-3.5, -16);
  ctx.lineTo(-7, -16);
  ctx.lineTo(-3, -2.4);
  ctx.lineTo(-12, -2.1);
  // left stabilizer
  ctx.lineTo(-15.5, -7);
  ctx.lineTo(-17.5, -7);
  ctx.lineTo(-16.2, -1.4);
  ctx.lineTo(-17.6, 0);
  ctx.lineTo(-16.2, 1.4);
  ctx.lineTo(-17.5, 7);
  ctx.lineTo(-15.5, 7);
  ctx.lineTo(-12, 2.1);
  ctx.lineTo(-3, 2.4);
  ctx.lineTo(-7, 16);
  ctx.lineTo(-3.5, 16);
  ctx.lineTo(3.5, 2.4);
  ctx.lineTo(11, 2.4);
  ctx.bezierCurveTo(14, 2.4, 17, 2.2, 17, 0);
  ctx.closePath();
}

function airliner(ctx: C) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.35)";
  ctx.shadowBlur = 4;
  airlinerPath(ctx);
  const g = ctx.createLinearGradient(0, -16, 0, 16);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.5, "#f1f4fa");
  g.addColorStop(1, "#c9d1e2");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 0.5;
  ctx.strokeStyle = "rgba(20,30,60,.35)";
  airlinerPath(ctx);
  ctx.stroke();
  // engines
  ctx.fillStyle = "#9aa5bd";
  for (const sy of [-1, 1]) {
    rr(ctx, -1.5, sy * 8 - 1.1, 5, 2.2, 1.1);
    ctx.fill();
  }
  // cockpit + tail accent
  ctx.fillStyle = "#24304d";
  ctx.beginPath();
  ctx.ellipse(13.8, 0, 1.6, 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MODE_META.plane.color;
  ctx.fillRect(-17, -0.7, 6, 1.4);
  // nav lights
  glow(ctx, -5.4, -16, 2.6, "rgba(255,70,70,.9)");
  glow(ctx, -5.4, 16, 2.6, "rgba(70,255,140,.9)");
}

function car(ctx: C, { paint, glass }: (typeof CAR_PAINT)[CarColor]) {
  // headlight beams
  for (const sy of [-1, 1]) {
    const g = ctx.createRadialGradient(15, sy * 4.5, 0, 15, sy * 4.5, 16);
    g.addColorStop(0, "rgba(255,246,200,.55)");
    g.addColorStop(1, "rgba(255,246,200,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(14, sy * 4.5);
    ctx.lineTo(32, sy * 4.5 - 7);
    ctx.lineTo(32, sy * 4.5 + 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,.5)";
  rr(ctx, -14, -7, 30, 16, 5);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -8, 0, 8);
  g.addColorStop(0, paint[0]);
  g.addColorStop(0.5, paint[1]);
  g.addColorStop(1, paint[2]);
  ctx.fillStyle = g;
  rr(ctx, -15, -8, 30, 16, 5.5);
  ctx.fill();
  // thin dark outline so white/silver cars still read on snow and desert
  ctx.strokeStyle = "rgba(10,14,24,.55)";
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // glass
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(2, -6); ctx.lineTo(7.5, -5.2); ctx.lineTo(7.5, 5.2); ctx.lineTo(2, 6); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-9, -5.4); ctx.lineTo(-6, -5.8); ctx.lineTo(-6, 5.8); ctx.lineTo(-9, 5.4); ctx.closePath(); ctx.fill();
  // roof highlight
  const r = ctx.createLinearGradient(0, -6, 0, 6);
  r.addColorStop(0, "rgba(255,255,255,.35)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = r;
  rr(ctx, -6, -5.6, 8, 11.2, 2);
  ctx.fill();
  // mirrors, lights
  ctx.fillStyle = paint[2];
  ctx.fillRect(2.5, -9.2, 2, 1.6);
  ctx.fillRect(2.5, 7.6, 2, 1.6);
  ctx.fillStyle = "#fff6c8";
  ctx.fillRect(13.6, -6.2, 1.6, 2.6);
  ctx.fillRect(13.6, 3.6, 1.6, 2.6);
  ctx.fillStyle = "#ff2a3a";
  ctx.fillRect(-15.2, -6.2, 1.4, 2.4);
  ctx.fillRect(-15.2, 3.8, 1.4, 2.4);
}

function ferry(ctx: C) {
  ctx.fillStyle = "rgba(0,0,0,.35)";
  hull(ctx, 1.2);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -7, 0, 7);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#cfd8e6");
  ctx.fillStyle = g;
  hull(ctx, 0);
  ctx.fill();
  ctx.strokeStyle = "#1d3b5a";
  ctx.lineWidth = 1.1;
  hull(ctx, 0);
  ctx.stroke();
  // decks
  ctx.fillStyle = "#e6edf6";
  rr(ctx, -11, -4.6, 18, 9.2, 2.2);
  ctx.fill();
  ctx.fillStyle = "#2a3a5c";
  rr(ctx, 3, -3.6, 4, 7.2, 1.2);
  ctx.fill();
  // funnel
  ctx.fillStyle = MODE_META.boat.color;
  rr(ctx, -6.5, -2.2, 4.5, 4.4, 1.4);
  ctx.fill();
  ctx.fillStyle = "#14243b";
  ctx.fillRect(-6.5, -0.6, 4.5, 1.2);
}

function hull(ctx: C, off: number) {
  ctx.beginPath();
  ctx.moveTo(18 + off, off);
  ctx.quadraticCurveTo(10 + off, -7.5 + off, -14 + off, -6.5 + off);
  ctx.lineTo(-15 + off, 6.5 + off);
  ctx.quadraticCurveTo(10 + off, 7.5 + off, 18 + off, off);
  ctx.closePath();
}

// ------------------------------------------------------------------ minimal badge

const GLYPHS: Record<Mode, string> = {
  plane: "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  car: "M5 17H3v-5l2-5h14l2 5v5h-2M3 12h18M9 17h6M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  train: "M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10h14M12 3v7M8 21l2-4M16 21l-2-4",
  boat: "M2 20c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0M4 16 3 12h18l-2 4M12 12V4l6 8M12 4 7 12",
};
const glyphCache = new Map<Mode, Path2D>();

function badge(ctx: C, mode: Mode, angle: number, size: number) {
  const col = MODE_META[mode].color;
  const r = size * 0.42;
  // heading pointer
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(r + size * 0.2, 0);
  ctx.lineTo(r - 2, -r * 0.45);
  ctx.lineTo(r - 2, r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = size * 0.15;
  ctx.fillStyle = "#0b1224";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = size * 0.07;
  ctx.strokeStyle = col;
  ctx.stroke();
  let p = glyphCache.get(mode);
  if (!p) glyphCache.set(mode, (p = new Path2D(GLYPHS[mode])));
  const k = (r * 1.15) / 24;
  ctx.translate(-12 * k, -12 * k);
  ctx.scale(k, k);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#ffffff";
  ctx.stroke(p);
}

// ------------------------------------------------------------------ classic (original flat icons)

function classic(ctx: C, mode: Mode, carColor: CarColor) {
  const col = MODE_META[mode].color;
  if (mode !== "plane") {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (mode === "plane") {
    const pts = [[15, 0], [12, -1.8], [3, -2.2], [-3, -13], [-6.5, -13], [-2.5, -2.2], [-10, -2], [-13, -7], [-15.5, -7], [-13.5, 0], [-15.5, 7], [-13, 7], [-10, 2], [-2.5, 2.2], [-6.5, 13], [-3, 13], [3, 2.2], [12, 1.8]];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,.45)";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fill();
  } else if (mode === "car") {
    ctx.fillStyle = "rgba(0,0,0,.5)"; rr(ctx, -15, -8, 31, 18, 6); ctx.fill();
    ctx.fillStyle = CAR_PAINT[carColor].paint[1]; rr(ctx, -15, -9, 30, 18, 6); ctx.fill();
    ctx.strokeStyle = "rgba(10,14,24,.55)"; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = "#1e2840"; rr(ctx, 2, -7, 7, 14, 2.5); ctx.fill(); rr(ctx, -11, -6.5, 5, 13, 2); ctx.fill();
  } else if (mode === "train") {
    ctx.fillStyle = "rgba(0,0,0,.5)"; rr(ctx, -22, -6, 45, 13, 5); ctx.fill();
    ctx.fillStyle = "#f4f1ff"; rr(ctx, -22, -7, 44, 14, 5); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-22, -2, 44, 4);
  } else {
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.quadraticCurveTo(10, -8, -16, -8); ctx.lineTo(-16, 8); ctx.quadraticCurveTo(10, 8, 18, 0); ctx.fill();
    ctx.fillStyle = col; rr(ctx, -10, -4.5, 14, 9, 2.5); ctx.fill();
  }
}

// ------------------------------------------------------------------ helpers

function rr(ctx: C, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function glow(ctx: C, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
