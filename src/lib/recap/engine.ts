import * as THREE from "three";
import { countryName, formatDistance, MODE_META, placeSubLabel, samePlace } from "../geo";
import type { CarColor, Units, VehicleStyle, VideoFormat } from "../types";
import { card, glowLine, pin, text, type Fonts } from "./draw";
import { clamp, cross, dot, mulberry32, norm, scale, smooth, sub, v3, type V3 } from "./math";
import { frameState, highlightAt, pointAt, type Plan, type PlannedLeg } from "./plan";
import type { Topology, GeometryCollection } from "topojson-specification";
import { drawVehicle, planeShadow, trainCar } from "./vehicles";

export const SIZES: Record<VideoFormat, { w: number; h: number; vfov: number }> = {
  portrait: { w: 1080, h: 1920, vfov: 40 },
  landscape: { w: 1920, h: 1080, vfov: 30 },
};
export const FPS = 30;

const VERT = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const FRAG = /* glsl */ `
  uniform sampler2D map; uniform vec3 sunDir;
  uniform sampler2D hl; uniform float hlA; // country highlight mask: r = fill, g = border
  varying vec2 vUv; varying vec3 vN; varying vec3 vView;
  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    float mu = clamp(dot(vN, vView), 0.0, 1.0);
    float lam = clamp(dot(vN, sunDir), 0.0, 1.0);
    float shade = (0.58 + 0.5 * lam) * (0.38 + 0.62 * pow(mu, 0.35));
    float haze = pow(1.0 - mu, 2.2);
    c = c * shade;
    vec2 m = texture2D(hl, vUv).rg;
    c = mix(c, c * 1.15 + vec3(0.16, 0.12, 0.04), m.r * hlA * 0.7);
    c += vec3(1.0, 0.8, 0.35) * m.g * hlA * 0.45;
    c = mix(c, vec3(0.37, 0.69, 1.0), 0.55 * haze);
    gl_FragColor = vec4(c, 1.0);
  }`;
const ATMO_FRAG = /* glsl */ `
  varying vec3 vN; varying vec3 vView;
  void main() {
    float f = clamp(dot(vN, vView), 0.0, 1.0);
    float g = pow(f, 2.6) * 1.25;
    gl_FragColor = vec4(vec3(0.35, 0.66, 1.0) * g, g);
  }`;

export type EngineOptions = {
  format: VideoFormat;
  units: Units;
  fonts: Fonts;
  vehicleStyle?: VehicleStyle;
  /** The user's car color (picked at random once, then kept). */
  carColor?: CarColor;
  /** Render-resolution factor (1 = full 1080p export). The landing-page demo uses ~0.5. */
  scale?: number;
  textureUrl?: string;
};

export class RecapEngine {
  readonly W: number;
  readonly H: number;
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private earthMat: THREE.ShaderMaterial;
  private plan: Plan;
  private opts: EngineOptions;
  private disposed = false;
  /** Country borders (alpha-2 ids) and the equirectangular mask the shader samples. */
  private countries: Map<string, number[][][][]> | null = null;
  private mask: { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; country: string | null } | null = null;

  constructor(plan: Plan, opts: EngineOptions) {
    this.plan = plan;
    this.opts = opts;
    const base = SIZES[opts.format];
    const sc = opts.scale ?? 1;
    const w = Math.round(base.w * sc), h = Math.round(base.h * sc), vfov = base.vfov;
    this.W = w;
    this.H = h;
    this.canvas = document.createElement("canvas");
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;

    const gl = document.createElement("canvas");
    gl.width = w;
    gl.height = h;
    this.renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, alpha: false });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shader output is already display-ready
    this.renderer.setClearColor(0x03050b, 1);

    this.camera = new THREE.PerspectiveCamera(vfov, w / h, 0.0005, 400);
    // Keep the subject clear of the cards: up a little in portrait, right of centre in landscape.
    if (h > w) this.camera.setViewOffset(w, h, 0, h * 0.07, w, h);
    else this.camera.setViewOffset(w, h, -w * 0.16, 0, w, h);
    this.earthMat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: null },
        sunDir: { value: new THREE.Vector3(0, 0, 1) },
        hl: { value: blankTexture() },
        hlA: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 256, 128), this.earthMat));
    this.scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(1.055, 128, 64),
        new THREE.ShaderMaterial({
          vertexShader: VERT.replace("vN = normalize", "vN = -normalize"),
          fragmentShader: ATMO_FRAG,
          side: THREE.BackSide,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.scene.add(stars());
  }

  get duration() {
    return this.plan.duration;
  }

  /** Swap in another plan without reloading textures (used by the landing-page demo loop). */
  setPlan(plan: Plan) {
    this.plan = plan;
  }

  setCarColor(carColor: CarColor) {
    this.opts = { ...this.opts, carColor };
  }

  setVehicleStyle(style: VehicleStyle) {
    this.opts = { ...this.opts, vehicleStyle: style };
  }

  async load() {
    const max = this.renderer.capabilities.maxTextureSize;
    const url = this.opts.textureUrl ?? (max >= 8192 ? "/earth/earth-8k.jpg" : "/earth/earth-4k.jpg");
    const tex = await new THREE.TextureLoader().loadAsync(url);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.earthMat.uniforms.map.value = tex;
    await Promise.all([
      document.fonts.load(`700 40px ${this.opts.fonts.display}`),
      document.fonts.load(`700 40px ${this.opts.fonts.body}`),
      document.fonts.load(`400 40px ${this.opts.fonts.body}`),
    ]).catch(() => undefined);
    // warm up shaders / upload texture
    await this.loadCountries();
    this.renderFrame(0);
  }

  /** Borders for the arrival highlight. Optional: without them the video simply has no highlight. */
  private async loadCountries() {
    try {
      const [{ feature }, res] = await Promise.all([import("topojson-client"), fetch("/geo/countries-50m.json")]);
      if (!res.ok) return;
      const topo = (await res.json()) as Topology<{ countries: GeometryCollection }>;
      const fc = feature(topo, topo.objects.countries);
      const map = new Map<string, number[][][][]>();
      for (const f of fc.features) {
        const g = f.geometry;
        const polys = g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
        const id = String(f.id);
        map.set(id, [...(map.get(id) ?? []), ...(polys as number[][][][])]);
      }
      this.countries = map;
      const size = Math.min(this.renderer.capabilities.maxTextureSize, (this.opts.scale ?? 1) < 0.75 ? 2048 : 4096);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size / 2;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.mask = { canvas, tex, country: null };
      this.earthMat.uniforms.hl.value = tex;
    } catch {
      this.countries = null;
    }
  }

  /** Redraw the mask for one country: red = filled shape, green = a thin border line for the glow. */
  private drawMask(country: string) {
    const mask = this.mask!;
    const { canvas } = mask;
    const ctx = canvas.getContext("2d")!;
    const W = canvas.width, H = canvas.height;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    const polys = this.countries?.get(country) ?? [];
    ctx.beginPath();
    for (const poly of polys)
      for (const ring of poly) {
        ring.forEach(([lon, lat], i) => {
          const x = ((lon + 180) / 360) * W, y = ((90 - lat) / 180) * H;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      }
    ctx.fillStyle = "#ff0000";
    ctx.fill("evenodd");
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "#00ff00";
    ctx.lineWidth = Math.max(0.75, W / 5200);
    ctx.lineJoin = "round";
    ctx.stroke();
    mask.country = country;
    mask.tex.needsUpdate = true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.mask?.tex.dispose();
    (this.earthMat.uniforms.map.value as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
  }

  // ------------------------------------------------------------------ frame

  renderFrame(t: number) {
    const { W, H, ctx, plan } = this;
    const fs = frameState(plan, t);
    const hl = this.countries ? highlightAt(plan, t) : null;
    if (hl && this.mask && this.mask.country !== hl.country) this.drawMask(hl.country);
    this.earthMat.uniforms.hlA.value = hl ? hl.alpha : 0;
    const { tgt, h } = fs.cam;
    const camPos = scale(norm(tgt), 1 + h);
    const north: V3 = [0, 1, 0];
    let up = sub(north, scale(norm(tgt), dot(north, norm(tgt))));
    if (Math.hypot(...up) < 1e-4) up = [0, 0, -1];
    this.camera.position.set(...camPos);
    this.camera.up.set(...norm(up));
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    // soft sun from the upper-left of the screen
    const right = norm(cross(norm(up), norm(camPos)));
    const sun = norm([
      -0.45 * right[0] + 0.55 * up[0] + 0.7 * norm(camPos)[0],
      -0.45 * right[1] + 0.55 * up[1] + 0.7 * norm(camPos)[1],
      -0.45 * right[2] + 0.55 * up[2] + 0.7 * norm(camPos)[2],
    ]);
    this.earthMat.uniforms.sunDir.value.set(...sun);
    this.renderer.render(this.scene, this.camera);
    ctx.drawImage(this.renderer.domElement, 0, 0);

    const project = (p: V3): [number, number, boolean] => {
      const v = new THREE.Vector3(...p).project(this.camera);
      const n = norm(p);
      const visible = v.z < 1 && dot(n, sub(camPos, p)) > 0;
      return [(v.x + 1) * 0.5 * W, (1 - v.y) * 0.5 * H, visible];
    };
    const runsOf = (pts: V3[]) => {
      const runs: [number, number][][] = [];
      let cur: [number, number][] = [];
      for (const p of pts) {
        const [x, y, vis] = project(p);
        if (vis) cur.push([x, y]);
        else if (cur.length) {
          runs.push(cur);
          cur = [];
        }
      }
      if (cur.length > 1) runs.push(cur);
      return runs.filter((r) => r.length > 1);
    };
    const near = h < 0.8;
    const k = W / 1080; // overlay scale relative to portrait width
    const s = Math.min(W, H) / 1080;

    // ---- routes (drawn so far)
    for (const pl of plan.legs) {
      if (t <= pl.t0) continue;
      const u = t >= pl.t1 ? 1 : (fs.activeLeg?.pl === pl ? fs.activeLeg.u : 1);
      const n = Math.max(2, Math.ceil(u * (pl.path.length - 1)) + 1);
      const part = pl.path.slice(0, n);
      part[part.length - 1] = pointAt(pl.path, u);
      const col = MODE_META[pl.leg.mode].color;
      const w = (near ? 6 : 4) * s;
      if (pl.leg.mode === "plane") {
        const gpart = pl.ground.slice(0, n);
        gpart[gpart.length - 1] = pointAt(pl.ground, u);
        glowLine(ctx, runsOf(gpart), "#000", 2.5 * s, { alpha: 0.3, glow: false });
        glowLine(ctx, runsOf(part), col, w, { dash: pl.returning ? [3 * s, 13 * s] : undefined });
      } else if (pl.leg.mode === "train") {
        glowLine(ctx, runsOf(part), col, w);
        glowLine(ctx, runsOf(part), "#ffffff", w * 0.35, { dash: [8 * s, 10 * s], glow: false, alpha: 0.8 });
      } else if (pl.leg.mode === "boat") {
        glowLine(ctx, runsOf(part), col, w, { dash: [2 * s, 11 * s] });
      } else {
        glowLine(ctx, runsOf(part), col, w, { dash: pl.returning ? [14 * s, 10 * s] : undefined });
      }
    }

    // ---- pins + labels
    const outroStart = plan.segs.at(-1)!.t0;
    const arriving = fs.seg.kind === "arrive" ? fs.seg.place : null;
    for (const st of plan.stops) {
      const [x, y, vis] = project(v3(st.place.lat, st.place.lon));
      if (!vis) continue;
      const u = (t - st.at) / 0.7;
      const isArriving = arriving && samePlace(arriving, st.place) && fs.seg.kind === "arrive" && (fs.seg as { major: boolean }).major;
      const color = st.isHome ? MODE_META.car.color : st.major ? "#ff5a6a" : MODE_META.plane.color;
      let label: Parameters<typeof pin>[7] = null;
      const inOutro = t > outroStart + 1.2;
      if (near || isArriving) {
        label = {
          name: st.place.name,
          sub: st.isHome ? `${placeSubLabel(st.place)} · home` : placeSubLabel(st.place),
          side: st.isHome || !st.major ? "down" : "up",
          big: !!isArriving,
        };
      } else if (inOutro && (st.major || st.isHome)) {
        label = { name: st.place.name, sub: "", side: "up" };
      }
      pin(ctx, this.opts.fonts, x, y, u, t + st.place.id % 7 * 0.13, color, label, near ? s : s * 0.75);
    }

    // ---- moving vehicle
    if (fs.activeLeg) this.drawMoving(fs.activeLeg.pl, fs.activeLeg.u, project, s);

    this.drawHud(t, fs, k, s);
  }

  private drawMoving(pl: PlannedLeg, u: number, project: (p: V3) => [number, number, boolean], s: number) {
    const { ctx } = this;
    const style = this.opts.vehicleStyle ?? "realistic";
    const mode = pl.leg.mode;
    // on-screen length of each vehicle, per look (× s = 1080p scale)
    const SIZE = {
      realistic: { plane: 88, car: 66, train: 62, boat: 80 },
      minimal: { plane: 72, car: 72, train: 72, boat: 72 },
      classic: { plane: 76, car: 54, train: 54, boat: 54 },
    }[style][mode] * s;
    const a = project(pointAt(pl.path, Math.max(0, u - 0.01)));
    const b = project(pointAt(pl.path, Math.min(1, u + 0.01)));
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [x, y, vis] = project(pointAt(pl.path, u));

    // trail behind the vehicle, in screen space (newest point first)
    const trail = (span: number, n = 24) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const q = project(pointAt(pl.path, Math.max(0, u - (span * i) / n)));
        if (!q[2]) break;
        pts.push([q[0], q[1]]);
      }
      return pts;
    };

    if (mode === "plane") {
      const [gx, gy, gv] = project(pointAt(pl.ground, u));
      if (gv) planeShadow(ctx, gx, gy, ang, 54 * s);
      if (style === "realistic") {
        // two fading contrails from the engines
        const pts = trail(0.08);
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.lineCap = "round";
          for (let i = 1; i < pts.length; i++) {
            const f = 1 - i / pts.length;
            const nx = -Math.sin(ang) * side * 8 * s * (1 + (1 - f) * 0.6);
            const ny = Math.cos(ang) * side * 8 * s * (1 + (1 - f) * 0.6);
            ctx.strokeStyle = `rgba(255,255,255,${0.75 * f * f})`;
            ctx.lineWidth = (3 + (1 - f) * 7) * s;
            ctx.beginPath();
            ctx.moveTo(pts[i - 1][0] + nx, pts[i - 1][1] + ny);
            ctx.lineTo(pts[i][0] + nx, pts[i][1] + ny);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      if (vis) drawVehicle(ctx, style, "plane", x, y, ang, SIZE);
      return;
    }
    if (!vis) return;

    if (mode === "boat" && style === "realistic") {
      // foam along the route + a V-shaped wake from the stern
      const pts = trail(0.12);
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 1; i < pts.length; i++) {
        const f = 1 - i / pts.length;
        ctx.strokeStyle = `rgba(235,250,255,${0.45 * f})`;
        ctx.lineWidth = (5 + (1 - f) * 10) * s;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
      const sx = x - Math.cos(ang) * SIZE * 0.45, sy = y - Math.sin(ang) * SIZE * 0.45;
      for (const side of [-1, 1]) {
        const wa = ang + Math.PI + side * 0.38;
        const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(wa) * SIZE * 1.4, sy + Math.sin(wa) * SIZE * 1.4);
        g.addColorStop(0, "rgba(255,255,255,.75)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 2.5 * s;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(wa) * SIZE * 1.4, sy + Math.sin(wa) * SIZE * 1.4);
        ctx.stroke();
      }
      ctx.restore();
      drawVehicle(ctx, style, "boat", x, y, ang, SIZE);
      return;
    }

    if (mode === "train" && style === "realistic") {
      // locomotive + two cars that follow the track around curves
      const carLen = SIZE;
      const pts = trail(Math.min(u, 0.4), 160);
      const at = (d: number): [number, number, number] | null => {
        let acc = 0;
        for (let i = 1; i < pts.length; i++) {
          const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (acc + seg >= d) {
            const r = (d - acc) / (seg || 1);
            const px = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * r;
            const py = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * r;
            return [px, py, Math.atan2(pts[i - 1][1] - pts[i][1], pts[i - 1][0] - pts[i][0])];
          }
          acc += seg;
        }
        return null;
      };
      for (let k = 2; k >= 1; k--) {
        const c = at(carLen * k + 2 * s * k);
        if (c) trainCar(ctx, c[0], c[1], c[2], carLen * 0.98, false);
      }
      trainCar(ctx, x, y, ang, carLen, true);
      return;
    }

    drawVehicle(ctx, style, mode, x, y, ang, SIZE, this.opts.carColor);
  }

  // ------------------------------------------------------------------ HUD / cards

  private drawHud(t: number, fs: ReturnType<typeof frameState>, k: number, s: number) {
    const { ctx, W, H, plan, opts } = this;
    const F = opts.fonts;
    const portrait = H > W;
    const fade = (a: number, b: number, d = 0.35) => smooth((t - a) / d) * (1 - smooth((t - b) / d));

    // vignettes for legibility
    const g1 = ctx.createLinearGradient(0, 0, 0, 430 * s);
    g1.addColorStop(0, "rgba(2,4,10,.72)");
    g1.addColorStop(1, "rgba(2,4,10,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, 430 * s);
    const g2 = ctx.createLinearGradient(0, H, 0, H - 640 * s);
    g2.addColorStop(0, "rgba(2,4,10,.82)");
    g2.addColorStop(1, "rgba(2,4,10,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, H - 640 * s, W, 640 * s);

    // header
    const ta = smooth(t / 0.8);
    const hx = portrait ? W / 2 : 80 * s;
    const align: CanvasTextAlign = portrait ? "center" : "left";
    text(ctx, `MY ${plan.year}`, hx, 150 * s, { size: 32 * s, font: F.body, color: "#ffc74d", alpha: ta, align, spacing: 10 * s, shadow: true });
    text(ctx, "Travel Recap", hx, 236 * s, { size: 88 * s, font: F.display, alpha: ta, align, shadow: true });

    const cx = portrait ? 64 * s : 80 * s;
    const cw = portrait ? W - 128 * s : 900 * s;
    const units = opts.units;
    const outro = plan.segs.at(-1)!;

    // trip card while flying to the start of each trip
    if (fs.seg.kind === "flyto") {
      const seg = fs.seg;
      const tr = plan.trips[seg.tripIndex];
      const a = fade(seg.t0, seg.t1 + 0.6, 0.3);
      const by = H - 420 * s + 26 * s * (1 - a);
      card(ctx, cx, by, cw, 176 * s, a, "#ffc74d");
      const dateTxt = plan.showTimeline && tr.date ? ` · ${new Date(tr.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }).toUpperCase()}` : "";
      text(ctx, `TRIP ${tr.index + 1} OF ${plan.trips.length}${dateTxt}`, cx + 46 * s, by + 62 * s, { size: 26 * s, font: F.body, color: "#ffc74d", alpha: a, spacing: 5 * s });
      text(ctx, tr.title, cx + 46 * s, by + 130 * s, { size: 54 * s, font: F.display, alpha: a, maxWidth: cw - 90 * s });
    }

    // leg / arrival card
    if (fs.seg.kind === "leg" || fs.seg.kind === "arrive") {
      let title = "", kind = "", accent = "#ffc74d", dist = "";
      let a = 1;
      if (fs.seg.kind === "leg") {
        const pl = plan.legs[fs.seg.legIndex];
        title = `${pl.leg.from.name}  →  ${pl.leg.to.name}`;
        kind = MODE_META[pl.leg.mode].verb.toUpperCase() + (pl.returning && samePlace(pl.leg.to, plan.home) ? " · HOME" : "");
        accent = MODE_META[pl.leg.mode].color;
        dist = formatDistance(pl.km, units);
        a = smooth((t - fs.seg.t0) / 0.3);
      } else if (fs.seg.major) {
        title = `${fs.seg.place.name}, ${countryName(fs.seg.place.country)}`;
        kind = "ARRIVED";
        accent = "#ff5a6a";
        a = smooth((t - fs.seg.t0) / 0.3) * (1 - smooth((t - fs.seg.t1 + 0.25) / 0.25));
      } else {
        a = 0;
      }
      if (a > 0) {
        const by = H - 420 * s + 26 * s * (1 - a);
        card(ctx, cx, by, cw, 176 * s, a, accent);
        text(ctx, kind, cx + 46 * s, by + 62 * s, { size: 26 * s, font: F.body, color: accent, alpha: a, spacing: 5 * s });
        if (dist) text(ctx, dist, cx + cw - 40 * s, by + 62 * s, { size: 28 * s, font: F.body, color: "#c8d2ea", alpha: a, align: "right" });
        text(ctx, title, cx + 46 * s, by + 130 * s, { size: 52 * s, font: F.body, alpha: a, maxWidth: cw - 90 * s });
      }
    }

    // running distance
    if (t < outro.t0 + 0.3 && t > plan.segs[1]?.t0) {
      const ma = 1 - smooth((t - outro.t0) / 0.3);
      const mx = portrait ? W / 2 : cx + cw / 2;
      text(ctx, formatDistance(fs.distanceKm, units).replace(/ (mi|km)$/, ""), mx, H - 128 * s, { size: 66 * s, font: F.display, alpha: ma, align: "center", shadow: true });
      text(ctx, units === "mi" ? "MILES TRAVELED" : "KILOMETERS TRAVELED", mx, H - 78 * s, { size: 24 * s, font: F.body, color: "#b3bed8", alpha: ma, align: "center", spacing: 6 * s });
    }

    // outro stats
    if (t > outro.t0 + 0.2) {
      const u = smooth((t - outro.t0 - 0.2) / 0.8);
      const st = plan.stats;
      const bh = 470 * s;
      const by = H - 560 * s + 40 * s * (1 - u);
      card(ctx, cx, by, cw, bh, u);
      const mx = cx + cw / 2;
      text(ctx, `${plan.year} IN TRAVEL`, mx, by + 72 * s, { size: 26 * s, font: F.body, color: "#ffc74d", alpha: u, align: "center", spacing: 7 * s });
      text(ctx, formatDistance(st.km, units).replace(/ (mi|km)$/, ""), mx, by + 186 * s, { size: 110 * s, font: F.display, alpha: u, align: "center" });
      text(ctx, units === "mi" ? "MILES TRAVELED" : "KILOMETERS TRAVELED", mx, by + 232 * s, { size: 24 * s, font: F.body, color: "#b3bed8", alpha: u, align: "center", spacing: 6 * s });
      const top: [string, string][] = [
        [String(st.trips), st.trips === 1 ? "TRIP" : "TRIPS"],
        [String(st.countries.length), st.countries.length === 1 ? "COUNTRY" : "COUNTRIES"],
        [String(st.cities.length), st.cities.length === 1 ? "CITY" : "CITIES"],
      ];
      top.forEach(([v, l], i) => {
        const x = cx + (cw * (i + 0.5)) / top.length;
        text(ctx, v, x, by + 312 * s, { size: 46 * s, font: F.display, alpha: u, align: "center" });
        text(ctx, l, x, by + 344 * s, { size: 18 * s, font: F.body, color: "#b3bed8", alpha: u, align: "center", spacing: 2 * s });
      });
      const modes = (["plane", "car", "train", "boat"] as const).filter((m) => st.byMode[m].legs > 0);
      const chipW = 182 * s, gap = 12 * s;
      let x0 = cx + cw / 2 - (modes.length * chipW + (modes.length - 1) * gap) / 2;
      for (const m of modes) {
        const n = st.byMode[m].legs;
        const lbl = m === "plane" ? "flight" : m === "car" ? "drive" : m === "train" ? "train" : "boat";
        ctx.save();
        ctx.globalAlpha = 0.16 * u;
        ctx.fillStyle = MODE_META[m].color;
        ctx.beginPath(); ctx.roundRect(x0, by + 380 * s, chipW, 56 * s, 28 * s); ctx.fill();
        ctx.restore();
        drawVehicle(ctx, "minimal", m, x0 + 34 * s, by + 408 * s, -Math.PI / 2, 40 * s);
        text(ctx, `${n} ${lbl}${n === 1 ? "" : "s"}`, x0 + 62 * s, by + 417 * s, { size: 24 * s, font: F.body, alpha: u, color: "#ffffff" });
        x0 += chipW + gap;
      }
    }

    // brand watermark + fades
    text(ctx, "globetrotted", W - 36 * s, H - 30 * s, { size: 22 * s, font: F.display, alpha: 0.55, align: "right" });
    const fadeIn = 1 - smooth(t / 0.6);
    const fadeOut = smooth((t - (plan.duration - 0.7)) / 0.7);
    const fa = clamp(fadeIn + fadeOut);
    if (fa > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fa})`;
      ctx.fillRect(0, 0, W, H);
    }
    void k;
  }
}

function stars() {
  const rnd = mulberry32(2026);
  const n = 2600;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = 120;
    const s = Math.sqrt(1 - u * u);
    pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    const b = 0.35 + rnd() ** 3 * 0.65;
    col.set([b, b, b * (0.9 + rnd() * 0.2)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
}

function blankTexture() {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
