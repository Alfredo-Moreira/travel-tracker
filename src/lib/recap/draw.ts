/** 2D overlay primitives drawn on top of the WebGL globe (vehicles, pins, labels, cards). */
import { MODE_META } from "../geo";
import type { Mode } from "../types";
import { backOut } from "./math";

export type Fonts = { display: string; body: string };
type C = CanvasRenderingContext2D;

export function roundRect(ctx: C, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function text(
  ctx: C,
  s: string,
  x: number,
  y: number,
  o: { size: number; font: string; weight?: number; color?: string; alpha?: number; align?: CanvasTextAlign; spacing?: number; shadow?: boolean; maxWidth?: number },
) {
  const { size, font, weight = 700, color = "#fff", alpha = 1, align = "left", spacing = 0, shadow = false } = o;
  if (alpha <= 0) return 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if ("letterSpacing" in ctx) (ctx as C & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  let w = ctx.measureText(s).width;
  let str = s;
  if (o.maxWidth && w > o.maxWidth) {
    while (str.length > 1 && ctx.measureText(str + "…").width > o.maxWidth) str = str.slice(0, -1);
    str += "…";
    w = ctx.measureText(str).width;
  }
  if (shadow) {
    ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.17;
    ctx.strokeStyle = "rgba(0,0,0,0.72)";
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
  return w;
}

export function glowLine(ctx: C, runs: [number, number][][], color: string, width: number, o: { dash?: number[]; alpha?: number; glow?: boolean } = {}) {
  const layers = o.glow === false ? [[width, 1]] : [[width * 4.2, 0.1], [width * 2.2, 0.22], [width, 1]];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  for (const [w, a] of layers) {
    ctx.globalAlpha = a * (o.alpha ?? 1);
    ctx.lineWidth = w;
    ctx.setLineDash(w === width && o.dash ? o.dash : []);
    ctx.beginPath();
    for (const r of runs) {
      ctx.moveTo(r[0][0], r[0][1]);
      for (let i = 1; i < r.length; i++) ctx.lineTo(r[i][0], r[i][1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ vehicles (top-down, pointing +x)

export function vehicle(ctx: C, mode: Mode, x: number, y: number, angle: number, size: number, opts: { shadow?: boolean } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = size / 30;
  ctx.scale(s, s);
  const col = MODE_META[mode].color;
  if (opts.shadow) {
    ctx.globalAlpha = 0.33;
    ctx.fillStyle = "#000";
    planePath(ctx);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (mode !== "plane") {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (mode === "plane") {
    planePath(ctx);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,.45)";
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-13.5, 0); ctx.lineTo(-15.5, -7); ctx.lineTo(-13, -7); ctx.lineTo(-11, -1); ctx.closePath();
    ctx.moveTo(-13.5, 0); ctx.lineTo(-15.5, 7); ctx.lineTo(-13, 7); ctx.lineTo(-11, 1); ctx.closePath();
    ctx.fill();
  } else if (mode === "car") {
    ctx.fillStyle = "rgba(0,0,0,.5)"; roundRect(ctx, -15, -8, 31, 18, 6); ctx.fill();
    ctx.fillStyle = "#f2404d"; roundRect(ctx, -15, -9, 30, 18, 6); ctx.fill();
    ctx.fillStyle = "#1e2840"; roundRect(ctx, 2, -7, 7, 14, 2.5); ctx.fill(); roundRect(ctx, -11, -6.5, 5, 13, 2); ctx.fill();
    ctx.fillStyle = "#d92636"; roundRect(ctx, -5, -7, 6, 14, 2); ctx.fill();
    ctx.fillStyle = "#fff8d0"; ctx.beginPath(); ctx.arc(14, -6, 1.8, 0, 7); ctx.arc(14, 6, 1.8, 0, 7); ctx.fill();
  } else if (mode === "train") {
    ctx.fillStyle = "rgba(0,0,0,.5)"; roundRect(ctx, -22, -6, 45, 13, 5); ctx.fill();
    ctx.fillStyle = "#f4f1ff"; roundRect(ctx, -22, -7, 44, 14, 5); ctx.fill();
    ctx.fillStyle = col; ctx.fillRect(-22, -2, 44, 4);
    ctx.fillStyle = "#1e2840"; roundRect(ctx, 13, -5, 6, 10, 2); ctx.fill();
    ctx.fillStyle = "rgba(30,40,64,.5)"; ctx.fillRect(-1, -7, 1.5, 14); ctx.fillRect(-12, -7, 1.5, 14);
  } else {
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-30, -11); ctx.lineTo(-30, 11); ctx.lineTo(-16, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.quadraticCurveTo(10, -8, -16, -8); ctx.lineTo(-16, 8); ctx.quadraticCurveTo(10, 8, 18, 0); ctx.fill();
    ctx.fillStyle = col; roundRect(ctx, -10, -4.5, 14, 9, 2.5); ctx.fill();
  }
  ctx.restore();
}

function planePath(ctx: C) {
  const pts = [[15, 0], [12, -1.8], [3, -2.2], [-3, -13], [-6.5, -13], [-2.5, -2.2], [-10, -2], [-13, -7], [-15.5, -7], [-13.5, 0], [-15.5, 7], [-13, 7], [-10, 2], [-2.5, 2.2], [-6.5, 13], [-3, 13], [3, 2.2], [12, 1.8]];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
}

// ------------------------------------------------------------------ pins

export function pin(
  ctx: C, fonts: Fonts, x: number, y: number, u: number, t: number, color: string,
  label: { name: string; sub: string; side: "up" | "down"; big?: boolean } | null, scale = 1,
) {
  if (u <= 0) return;
  const k = backOut(u) * scale;
  const rp = (t * 0.8) % 1;
  ctx.save();
  ctx.globalAlpha = 0.6 * (1 - rp) * Math.min(1, u * 2);
  ctx.strokeStyle = color; ctx.lineWidth = 3 * scale;
  ctx.beginPath(); ctx.arc(x, y, (12 + 40 * rp) * scale, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.35; ctx.fillStyle = "#000";
  ctx.beginPath(); ctx.arc(x, y + 2, 14 * k, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(x, y, 13 * k, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, 9 * k, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (!label) return;
  const la = Math.min(1, Math.max(0, (u - 0.25) / 0.75));
  if (la <= 0) return;
  const fs = (label.big ? 64 : 44) * scale, fs2 = (label.big ? 27 : 22) * scale;
  const dy = 12 * (1 - la);
  if (label.side === "up") {
    text(ctx, label.name, x, y - 46 * scale - (fs2 + 12) + dy, { size: fs, font: fonts.display, align: "center", alpha: la, shadow: true });
    text(ctx, label.sub.toUpperCase(), x, y - 40 * scale + dy, { size: fs2, font: fonts.body, weight: 700, align: "center", alpha: la, shadow: true, spacing: 2, color: "#e9eefb" });
  } else {
    text(ctx, label.name, x, y + 46 * scale + fs * 0.8 - dy, { size: fs, font: fonts.display, align: "center", alpha: la, shadow: true });
    text(ctx, label.sub.toUpperCase(), x, y + 46 * scale + fs * 0.8 + fs2 + 12 - dy, { size: fs2, font: fonts.body, weight: 700, align: "center", alpha: la, shadow: true, spacing: 2, color: "#e9eefb" });
  }
}

export function card(ctx: C, x: number, y: number, w: number, h: number, alpha: number, accent?: string) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = 0.8 * alpha;
  ctx.fillStyle = "#0a1020";
  roundRect(ctx, x, y, w, h, 30); ctx.fill();
  ctx.globalAlpha = 0.14 * alpha;
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 30); ctx.stroke();
  if (accent) {
    ctx.globalAlpha = alpha; ctx.fillStyle = accent;
    roundRect(ctx, x, y + 30, 9, h - 60, 4.5); ctx.fill();
  }
  ctx.restore();
}
