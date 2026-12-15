/** Small vector helpers. World frame matches three.js SphereGeometry UVs (y = north pole). */
export type V3 = [number, number, number];

const RAD = Math.PI / 180;
export function v3(lat: number, lon: number): V3 {
  const la = lat * RAD, lo = lon * RAD;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
}
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => scale(a, 1 / (len(a) || 1));
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const angle = (a: V3, b: V3) => Math.acos(Math.min(1, Math.max(-1, dot(norm(a), norm(b)))));

export function slerp(a: V3, b: V3, u: number): V3 {
  const om = angle(a, b);
  if (om < 1e-6) return norm(add(scale(a, 1 - u), scale(b, u)));
  if (Math.PI - om < 1e-3) {
    // antipodal: go through an arbitrary perpendicular
    const p = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return u < 0.5 ? slerp(a, p, u * 2) : slerp(p, b, u * 2 - 1);
  }
  const s = Math.sin(om);
  return add(scale(a, Math.sin((1 - u) * om) / s), scale(b, Math.sin(u * om) / s));
}

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smooth = (u: number) => {
  u = clamp(u);
  return u * u * (3 - 2 * u);
};
export const easeInOut = (u: number) => {
  u = clamp(u);
  return u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
};
export const backOut = (u: number) => {
  u = clamp(u);
  const c = 1.70158;
  return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2;
};

/** Rotate a unit vector around the north axis by `deg` degrees of longitude. */
export function spinLon(a: V3, deg: number): V3 {
  const r = deg * RAD, c = Math.cos(r), s = Math.sin(r);
  // longitude increases toward -z in our frame
  return [a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c];
}

/** Deterministic PRNG so every export is identical. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
