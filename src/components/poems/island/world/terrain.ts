/**
 * The shape of the island: one height field that everything else reads.
 * The ground mesh, the grass, the trees, the stream, the camera and the
 * clicks on the ground all use the same numbers, so nothing floats or sinks.
 *
 * Units are metres. +z faces the arriving visitor, the cliff is at -z.
 */

import { rng } from "@/components/projects/stage/kit";

/* ── Noise ──────────────────────────────────────────────────────────────── */

const PERM = (() => {
  const r = rng("stardust-perm");
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const out = new Uint8Array(512);
  for (let i = 0; i < 512; i++) out[i] = p[i & 255];
  return out;
})();

const GX = new Float32Array(256);
const GY = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  GX[i] = Math.cos((i / 256) * Math.PI * 2);
  GY[i] = Math.sin((i / 256) * Math.PI * 2);
}

/** Gradient noise, about -0.7..0.7. `period` (≤ 256) makes it tile. */
export function perlin(x: number, y: number, period = 256) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = PERM[PERM[x0] + y0];
  const b = PERM[PERM[x1] + y0];
  const c = PERM[PERM[x0] + y1];
  const d = PERM[PERM[x1] + y1];
  const na = GX[a] * fx + GY[a] * fy;
  const nb = GX[b] * (fx - 1) + GY[b] * fy;
  const nc = GX[c] * fx + GY[c] * (fy - 1);
  const nd = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const p = na + (nb - na) * u;
  return p + (nc + (nd - nc) * u - p) * v;
}

export function fbm(x: number, y: number, oct = 4) {
  let s = 0;
  let a = 0.5;
  for (let i = 0; i < oct; i++) {
    s += a * perlin(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
    a *= 0.5;
  }
  return s;
}

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ── The stream ─────────────────────────────────────────────────────────── */

export interface PathPoint {
  x: number;
  z: number;
  /** half width of the water */
  w: number;
  /** water level */
  y: number;
}

function catmull(p: number[][], per: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)];
    const b = p[i];
    const c = p[i + 1];
    const d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push(
        b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)),
      );
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

/** Island edge, as a distance from the middle for each direction. */
export function rim(a: number) {
  return 55 + 4.5 * Math.sin(a * 3 + 1) + 2.6 * Math.sin(a * 5 + 0.4) + 1.4 * Math.sin(a * 11 + 2.1) + 0.7 * Math.sin(a * 23);
}

export const FALL = { x: 2, z: -17, top: 17.4, half: 3.3 };
const POOL_Y = 0;

/** Pool under the fall, then the stream across the meadow, to the rim. */
export const STREAM: PathPoint[] = (() => {
  const raw = catmull(
    [
      [2, -17.5, 6.6, 0],
      [2, -12, 8.6, 0],
      [1, -6, 6.4, 0],
      [-3, 1, 2.6, -0.1],
      [-10, 9, 2.1, -0.45],
      [-8, 18, 2.2, -0.8],
      [0, 26, 2.3, -1.1],
      [9, 33, 2.4, -1.5],
      [14, 43, 2.6, -1.9],
      [19, 56, 2.9, -2.3],
      [22, 66, 3, -2.6],
    ],
    12,
  );
  const pts: PathPoint[] = [];
  for (const [x, z, w, y] of raw) {
    if (z > 0 && Math.hypot(x, z) > rim(Math.atan2(z, x)) + 0.25) break;
    pts.push({ x, z, w, y: Math.min(POOL_Y, y) });
  }
  return pts;
})();

/** Stream on the plateau, feeding the fall. */
export const HEADWATER: PathPoint[] = Array.from({ length: 24 }, (_, i) => {
  const t = i / 23;
  const z = mix(-50, FALL.z - 1.1, t);
  return { x: FALL.x + Math.sin((z - FALL.z) * 0.16) * 4 * (1 - t), z, w: FALL.half * mix(0.8, 1, t), y: FALL.top };
});

function nearest(path: PathPoint[], x: number, z: number) {
  let best = 1e9;
  let w = 1;
  let y = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const ex = x - a.x - dx * t;
    const ez = z - a.z - dz * t;
    const ww = a.w + (b.w - a.w) * t;
    const d = Math.sqrt(ex * ex + ez * ez) - ww;
    if (d < best) {
      best = d;
      w = ww;
      y = a.y + (b.y - a.y) * t;
    }
  }
  return { d: best, w, y };
}

/* ── Fixed places ───────────────────────────────────────────────────────── */

export const CABIN = { x: 29, z: 9, y: 3.4, turn: -1.05 };

/** The footbridge: where the trail meets the stream. */
export const BRIDGE = (() => {
  let k = 0;
  let best = 1e9;
  STREAM.forEach((p, i) => {
    const d = Math.hypot(p.x + 9.2, p.z - 14);
    if (d < best && i > 0 && i < STREAM.length - 1) {
      best = d;
      k = i;
    }
  });
  const a = STREAM[k - 1];
  const b = STREAM[k + 1];
  const p = STREAM[k];
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  // unit vector across the stream
  return { x: p.x, z: p.z, ax: -(b.z - a.z) / l, az: (b.x - a.x) / l, half: 5, wide: 1.1, y: p.y + 0.95, rise: 0.75 };
})();

/** Trodden trail: front meadow, bridge, pool side, cabin. */
const TRAIL = catmull(
  [
    [-26, 34],
    [-21, 24],
    [BRIDGE.x - BRIDGE.ax * 6 * Math.sign(BRIDGE.ax), BRIDGE.z - BRIDGE.az * 6 * Math.sign(BRIDGE.ax)],
    [BRIDGE.x + BRIDGE.ax * 6 * Math.sign(BRIDGE.ax), BRIDGE.z + BRIDGE.az * 6 * Math.sign(BRIDGE.ax)],
    [6, 11],
    [12, 2],
    [18, 6],
    [25, 11.5],
  ],
  8,
).map(([x, z]) => ({ x, z, w: 0.55, y: 0 }));

/* ── The height field ───────────────────────────────────────────────────── */

export const SPAN = 132;

export interface World {
  n: number;
  h: Float32Array;
  /** 0..1 how much grass may grow */
  grass: Float32Array;
  /** metres to the nearest water, clipped to 0..8 */
  wet: Float32Array;
  /** 0..1 worn trail */
  trail: Float32Array;
  height: (x: number, z: number) => number;
  sample: (a: Float32Array, x: number, z: number) => number;
  /** upward part of the surface normal: 1 flat, 0 vertical */
  flat: (x: number, z: number) => number;
  /** where a person stands, bridge included */
  walk: (x: number, z: number) => number;
  inside: (x: number, z: number, margin?: number) => boolean;
}

export function bridgeAt(x: number, z: number) {
  const dx = x - BRIDGE.x;
  const dz = z - BRIDGE.z;
  const along = dx * BRIDGE.ax + dz * BRIDGE.az;
  const across = -dx * BRIDGE.az + dz * BRIDGE.ax;
  if (Math.abs(along) > BRIDGE.half || Math.abs(across) > BRIDGE.wide) return null;
  const s = along / BRIDGE.half;
  return BRIDGE.y + BRIDGE.rise * (1 - s * s);
}

function shape(x: number, z: number) {
  const r = Math.hypot(x, z);
  const edge = rim(Math.atan2(z, x));

  // meadow: soft hills, a little higher toward the sides
  let low = 1.5 + fbm(x * 0.045 + 3, z * 0.045, 4) * 5.2 + fbm(x * 0.17, z * 0.17 + 40, 3) * 0.9 + 2.4 * smooth(12, 46, Math.abs(x + 4));
  low = Math.max(low, 0.5);
  const cab = Math.hypot(x - CABIN.x, z - CABIN.z);
  low = mix(CABIN.y, low, smooth(4.6, 12, cab));

  const s = nearest(STREAM, x, z);
  const bank = s.d > 0 ? s.y + 0.16 + (low - s.y) * smooth(-0.6, 9.5, s.d) * 0.98 : s.y + 0.16 - 1.5 * smooth(0, 1.9, -s.d);
  let h = bank;

  // cliff: an amphitheatre that wraps the pool, easing into slopes at the sides
  const mid = smooth(3.5, 9, Math.abs(x - FALL.x));
  const line = FALL.z + 0.011 * x * x + (fbm(x * 0.09, 7.3, 4) * 7 + fbm(x * 0.35, z * 0.12, 3) * 2.4) * mid;
  const soft = 0.9 + 15 * smooth(24, 46, Math.abs(x)) + mid * 1.1;
  const top = 17.6 + fbm(x * 0.06 + 11, z * 0.06, 4) * 5 * smooth(0, 7, Math.abs(z - line)) * smooth(3, 22, Math.abs(x - FALL.x)) + 3 * smooth(-28, -50, z);
  // ledges, so the wall reads as broken rock and not as a smooth ramp
  let k = smooth(line + soft, line - soft, z);
  const steps = 5;
  const st = k * steps + fbm(x * 0.22, z * 0.22 + 60, 3) * 0.9 * mid;
  const ledge = (Math.floor(st) + smooth(0.25, 0.95, st - Math.floor(st))) / steps;
  k = mix(k, Math.min(1, Math.max(0, ledge)), 0.6 * mid * smooth(0, 0.08, k) * smooth(1, 0.92, k));
  h = mix(h, top, k);

  let wet = s.d;
  if (z < line + 3) {
    const f = nearest(HEADWATER, x, z);
    if (z < FALL.z + 0.4) {
      const bed = f.d > 0 ? mix(f.y + 0.16, h, smooth(-0.4, 5, f.d)) : f.y + 0.16 - 1.2 * smooth(0, 1.2, -f.d);
      if (k > 0.35) h = mix(h, bed, smooth(0.35, 0.8, k));
      wet = k > 0.5 ? f.d : Math.min(wet, f.d);
    }
  }

  // the edge crumbles away
  const e = edge - r;
  h -= 1.6 * smooth(4, 0, e) * (s.d > 1.5 ? 1 : 0.15) * (0.6 + fbm(x * 0.3, z * 0.3, 2));
  const t = nearest(TRAIL as PathPoint[], x, z);
  const trail = smooth(0.9, -0.4, t.d + fbm(x * 0.5, z * 0.5, 2) * 0.8) * (1 - k);
  h -= trail * 0.07;
  return { h, wet, trail, k, e };
}

let cache: World | null = null;

/** Builds the world once and keeps it (about a quarter of a second). */
export function getWorld(): World {
  if (cache) return cache;
  const n = 420;
  const h = new Float32Array(n * n);
  const wet = new Float32Array(n * n);
  const trail = new Float32Array(n * n);
  const grass = new Float32Array(n * n);
  const step = SPAN / (n - 1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -SPAN / 2 + i * step;
      const z = -SPAN / 2 + j * step;
      const q = j * n + i;
      if (Math.hypot(x, z) > 68) {
        h[q] = -6;
        continue;
      }
      const s = shape(x, z);
      h[q] = s.h;
      wet[q] = Math.min(8, Math.max(0, s.wet));
      trail[q] = s.trail;
      grass[q] = s.e > 0.6 ? 1 : 0;
    }
  }
  const sample = (a: Float32Array, x: number, z: number) => {
    const u = Math.min(n - 1.001, Math.max(0, (x + SPAN / 2) / step));
    const v = Math.min(n - 1.001, Math.max(0, (z + SPAN / 2) / step));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const q = j * n + i;
    return (a[q] * (1 - fu) + a[q + 1] * fu) * (1 - fv) + (a[q + n] * (1 - fu) + a[q + n + 1] * fu) * fv;
  };
  const height = (x: number, z: number) => sample(h, x, z);
  const flat = (x: number, z: number) => {
    const e = 0.45;
    const dx = (height(x + e, z) - height(x - e, z)) / (2 * e);
    const dz = (height(x, z + e) - height(x, z - e)) / (2 * e);
    return 1 / Math.sqrt(1 + dx * dx + dz * dz);
  };
  for (let j = 1; j < n - 1; j++) {
    for (let i = 1; i < n - 1; i++) {
      const q = j * n + i;
      const dx = (h[q + 1] - h[q - 1]) / (2 * step);
      const dz = (h[q + n] - h[q - n]) / (2 * step);
      const ny = 1 / Math.sqrt(1 + dx * dx + dz * dz);
      const x = -SPAN / 2 + i * step;
      const z = -SPAN / 2 + j * step;
      grass[q] *= smooth(0.74, 0.9, ny) * smooth(0.1, 0.7, wet[q]) * (1 - 0.95 * trail[q]);
      if (Math.hypot(x - CABIN.x, z - CABIN.z) < 4.2) grass[q] = 0;
    }
  }
  const walk = (x: number, z: number) => {
    const b = bridgeAt(x, z);
    const g = height(x, z);
    return b === null ? g : Math.max(b, g);
  };
  const inside = (x: number, z: number, margin = 1.5) => Math.hypot(x, z) < rim(Math.atan2(z, x)) - margin;
  cache = { n, h, grass, wet, trail, height, sample, flat, walk, inside };
  return cache;
}

/** First point where a ray meets the ground, or null. */
export function castGround(w: World, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max = 190) {
  let t = 0.5;
  let last = 0;
  while (t < max) {
    const x = o.x + d.x * t;
    const y = o.y + d.y * t;
    const z = o.z + d.z * t;
    const on = w.inside(x, z, 0.2);
    const gap = on ? y - w.walk(x, z) : 5;
    if (on && gap < 0) {
      let a = last;
      let b = t;
      for (let i = 0; i < 9; i++) {
        const m = (a + b) / 2;
        const mx = o.x + d.x * m;
        const mz = o.z + d.z * m;
        if (o.y + d.y * m < w.walk(mx, mz)) b = m;
        else a = m;
      }
      return { x: o.x + d.x * b, y: o.y + d.y * b, z: o.z + d.z * b, t: b };
    }
    last = t;
    t += Math.max(0.25, Math.min(3, Math.abs(gap) * 0.35));
    if (y < -8 && d.y < 0) return null;
  }
  return null;
}

/* ── What stands on it ──────────────────────────────────────────────────── */

const LANTERN_SPOTS: [number, number][] = [
  [11.5, -1.5],
  [-20, 17],
  [20, 22],
  [-14, 36],
  [-28, 2],
  [2, 40],
  [36, 24],
  [-36, 20],
];

export function lanternSpots(n: number) {
  const w = getWorld();
  return Array.from({ length: n }, (_, i) => {
    let [x, z] = LANTERN_SPOTS[i % LANTERN_SPOTS.length];
    // past the prepared spots, step sideways so none overlap
    x += Math.floor(i / LANTERN_SPOTS.length) * 3.5;
    z += Math.floor(i / LANTERN_SPOTS.length) * 1.5;
    return { x, z, y: w.height(x, z) };
  });
}

export interface Place {
  id: string;
  name: string;
  x: number;
  z: number;
  /** direction of the first view: a point to look at */
  look: [number, number, number];
}

export const PLACES: Place[] = [
  { id: "meadow", name: "The meadow", x: 12, z: 25, look: [-3, 15.5, -17] },
  { id: "bridge", name: "The bridge", x: BRIDGE.x, z: BRIDGE.z, look: [2, 9, -17] },
  { id: "falls", name: "Foot of the falls", x: 9.5, z: -3, look: [1.2, 9, -17] },
  { id: "top", name: "Above the falls", x: -7.6, z: -20.6, look: [9, 12.5, 30] },
  { id: "edge", name: "The western edge", x: -46.7, z: -8.4, look: [-200, 30, -75] },
  { id: "cabin", name: "The cabin", x: 25, z: 18.5, look: [28.5, 6.5, 8] },
];

export interface Spot {
  x: number;
  y: number;
  z: number;
  s: number;
  r: number;
}

function clear(x: number, z: number, pad: number) {
  if (PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < 4.5 + pad)) return false;
  if (LANTERN_SPOTS.some(([a, b], i) => Math.hypot(a - x, b - z) < (i < 3 ? 4 : 2.5) + pad)) return false;
  if (Math.hypot(CABIN.x - x, CABIN.z - z) < 6.5 + pad) return false;
  // from the first, far view the lanterns and the cabin window must not hide behind a tree
  const front = [...LANTERN_SPOTS.slice(0, 3).map(([a, b]) => [a + (a > 0 ? 0.9 : -0.9), b]), [CABIN.x - 2, CABIN.z + 2]];
  if (
    pad >= 0 &&
    front.some(([a, b]) => {
      const dx = 5 - a;
      const dz = 112 - b;
      const n = Math.hypot(dx, dz);
      const t = Math.min(34, Math.max(0, ((x - a) * dx + (z - b) * dz) / n));
      return Math.hypot(x - a - (dx / n) * t, z - b - (dz / n) * t) < 2.7;
    })
  )
    return false;
  // keep the first views open: nothing tall on the line from a place to what it looks at
  return !PLACES.some((p) => {
    const dx = p.look[0] - p.x;
    const dz = p.look[2] - p.z;
    const l = Math.min(30, Math.hypot(dx, dz));
    const n = Math.hypot(dx, dz);
    const t = Math.min(l, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / n));
    return Math.hypot(x - p.x - (dx / n) * t, z - p.z - (dz / n) * t) < 3 + pad;
  });
}

/** Pines in groves: dense on the plateau and the flanks, open in the meadow. */
export function pineSpots(max: number): Spot[] {
  const w = getWorld();
  const r = rng("pines");
  const out: Spot[] = [];
  for (let i = 0; i < 9000 && out.length < max; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 56;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!w.inside(x, z, 2)) continue;
    if (w.sample(w.wet, x, z) < 1.6 || w.flat(x, z) < 0.8 || w.sample(w.trail, x, z) > 0.1) continue;
    const y = w.height(x, z);
    const plateau = y > 13;
    const grove = fbm(x * 0.05 + 50, z * 0.05 + 20, 3) + (plateau ? 0.14 : 0) + smooth(26, 46, Math.abs(x)) * 0.16 - smooth(28, 48, z) * 0.25;
    if (grove < 0.06 + r() * 0.12) continue;
    if (!clear(x, z, 0)) continue;
    const s = 0.62 + r() * r() * 0.75 + (plateau ? 0.05 : 0);
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 1.5 + (p.s + s) * 0.9)) continue;
    out.push({ x, y: y - 0.12, z, s, r: r() * Math.PI * 2 });
  }
  return out;
}

/** Boulders: rubble at the foot of the cliff, stones along the stream and rim. */
export function rockSpots(max: number): Spot[] {
  const w = getWorld();
  const r = rng("rocks");
  const out: Spot[] = [];
  const put = (x: number, z: number, s: number, sink = 0.25) => out.push({ x, y: w.height(x, z) - s * sink, z, s, r: r() * Math.PI * 2 });
  // guards on both sides of the fall and in the pool
  put(FALL.x - 5.2, FALL.z + 1.2, 2.6, 0.1);
  put(FALL.x + 5.4, FALL.z + 1.4, 2.4, 0.1);
  put(FALL.x - 4.4, FALL.z - 0.8, 1.7, 0.2);
  put(FALL.x + 4.5, FALL.z - 0.9, 1.9, 0.2);
  put(FALL.x - 3.1, FALL.z + 4.4, 1.35, -0.3);
  put(FALL.x + 2.8, FALL.z + 3.6, 1.1, -0.35);
  put(FALL.x + 4.3, FALL.z + 6, 0.9, -0.4);
  for (let i = 0; i < 6000 && out.length < max; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 57;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!w.inside(x, z, 0.6)) continue;
    // nothing may stick out through the falling water
    if (Math.abs(x - FALL.x) < 5 && z > FALL.z - 5 && z < FALL.z + 4.5) continue;
    const wet = w.sample(w.wet, x, z);
    const f = w.flat(x, z);
    const y = w.height(x, z);
    if (w.sample(w.trail, x, z) > 0.05) continue;
    if (!clear(x, z, -2) || bridgeAt(x, z) !== null) continue;
    const cliffFoot = y < 7 && z < -4 && w.height(x, z - 3.5) - y > 4;
    if (cliffFoot && f > 0.6) put(x, z, 0.7 + r() * 1.7, 0.2);
    else if (wet > 0 && wet < 1.4 && r() < 0.6) put(x, z, 0.25 + r() * r() * 0.9, 0.3);
    else if (wet === 0 && r() < 0.07) put(x, z, 0.5 + r() * 0.5, -0.4);
    else if (f > 0.5 && f < 0.72 && r() < 0.35) put(x, z, 0.8 + r() * 1.6, 0.3);
    else if (r() < 0.03) put(x, z, 0.3 + r() * 1.1, 0.35);
  }
  return out;
}
