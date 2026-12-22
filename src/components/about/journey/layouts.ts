/**
 * Point layouts for the "equations to silicon" journey. Every stage is the
 * same N points in a different arrangement, so the scene can morph one into
 * the next: signal math → RTL microarchitecture → 45nm layout → FPGA & PCB.
 *
 * Each point carries an accent (0 = ice blue, 1 = gold) per stage. Points
 * are sorted left to right in every stage so a morph flows across the frame
 * instead of scattering.
 */

import { rng } from "@/components/projects/stage/kit";

export type V3 = [number, number, number];

export interface Label {
  text: string;
  pos: V3;
  size?: number;
  gold?: boolean;
}

export interface Layouts {
  n: number;
  pos: Float32Array[]; // 4 stages, n*3 each
  acc: Float32Array; // n*4
  rnd: Float32Array; // n
  paths: V3[][]; // gold pulse route per stage
  labels: Label[][]; // floating labels per stage
}

type Pt = [number, number, number, number]; // x, y, z, accent

/** the signal before and after filtering (stage 1 shows both) */
export const noisy = (x: number) => 0.55 * Math.sin(2.1 * x) + 0.22 * Math.sin(9.3 * x + 0.7) + 0.12 * Math.sin(17.1 * x + 2.1);
export const clean = (x: number) => 0.55 * Math.sin(2.1 * x);

function split(n: number, fr: number[]) {
  const out = fr.map((f) => Math.floor(n * f));
  out[out.length - 1] += n - out.reduce((a, b) => a + b, 0);
  return out;
}

/** points evenly along a polyline */
function alongLine(pts: V3[], count: number, acc: number, r: () => number, jitter = 0.01): Pt[] {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    seg.push(l);
    total += l;
  }
  const out: Pt[] = [];
  for (let k = 0; k < count; k++) {
    let d = r() * total;
    let i = 0;
    while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
    const t = seg[i] ? d / seg[i] : 0;
    const a = pts[i];
    const b = pts[i + 1] ?? a;
    out.push([
      a[0] + (b[0] - a[0]) * t + (r() - 0.5) * jitter,
      a[1] + (b[1] - a[1]) * t + (r() - 0.5) * jitter,
      a[2] + (b[2] - a[2]) * t + (r() - 0.5) * jitter,
      acc,
    ]);
  }
  return out;
}

const rect = (x0: number, z0: number, x1: number, z1: number, y: number): V3[] => [
  [x0, y, z0],
  [x1, y, z0],
  [x1, y, z1],
  [x0, y, z1],
  [x0, y, z0],
];

/* ------------------------------------------------------------------ */
/* 01 · Signal math: a live wave field, the noisy input and the clean   */
/* output hovering over it                                              */
/* ------------------------------------------------------------------ */
function signal(n: number, r: () => number) {
  const [field, inp, outp, axis] = split(n, [0.7, 0.12, 0.13, 0.05]);
  const pts: Pt[] = [];
  // the field's y is animated in the shader, so it lies flat here
  const cols = Math.ceil(Math.sqrt(field * 1.4));
  const rows = Math.ceil(field / cols);
  for (let k = 0; k < field; k++) {
    const i = k % cols;
    const j = Math.floor(k / cols);
    pts.push([-4.6 + (i / (cols - 1)) * 9.2 + (r() - 0.5) * 0.02, 0, -3.2 + (j / Math.max(1, rows - 1)) * 6.4 + (r() - 0.5) * 0.02, 0]);
  }
  const lineIn: V3[] = [];
  const lineOut: V3[] = [];
  for (let i = 0; i <= 240; i++) {
    const x = -4.2 + (i / 240) * 8.4;
    lineIn.push([x, 1.9 + noisy(x), -1.4]);
    lineOut.push([x, 1.9 + clean(x), 0.9]);
  }
  pts.push(...alongLine(lineIn, inp, 0.35, r, 0.015));
  pts.push(...alongLine(lineOut, outp, 1, r, 0.012));
  pts.push(...alongLine([[-4.4, 1.9, 0.9], [4.4, 1.9, 0.9]], axis, 0.15, r, 0.004));
  return {
    pts,
    path: lineOut,
    labels: [
      { text: "math", pos: [0, 3.2, 0] as V3, size: 0.6, gold: true },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* 02 · RTL microarchitecture: blocks of a pipelined datapath + buses   */
/* ------------------------------------------------------------------ */
const BLOCKS: { name: string; x: number; z: number; w: number; d: number; h: number; acc: number }[] = [
  { name: "FETCH", x: -3.4, z: -1.5, w: 1.4, d: 1.0, h: 0.45, acc: 0 },
  { name: "DECODE", x: -1.5, z: -1.5, w: 1.5, d: 1.0, h: 0.45, acc: 0 },
  { name: "REG FILE", x: 0.6, z: -1.5, w: 1.6, d: 1.2, h: 0.7, acc: 0 },
  { name: "MAC", x: 0.6, z: 0.6, w: 1.8, d: 1.4, h: 0.9, acc: 0.45 },
  { name: "ALU", x: 2.9, z: -1.3, w: 1.3, d: 1.0, h: 0.6, acc: 0 },
  { name: "MEM", x: 3.0, z: 1.0, w: 1.4, d: 1.2, h: 0.6, acc: 0 },
  { name: "CTRL", x: -2.4, z: 0.9, w: 1.6, d: 1.1, h: 0.35, acc: 0 },
];
const at = (name: string) => BLOCKS.find((b) => b.name === name)!;

function rtl(n: number, r: () => number) {
  const [edges, tops, buses] = split(n, [0.55, 0.22, 0.23]);
  const pts: Pt[] = [];
  const perEdge = Math.floor(edges / BLOCKS.length);
  BLOCKS.forEach((b, bi) => {
    const x0 = b.x - b.w / 2,
      x1 = b.x + b.w / 2,
      z0 = b.z - b.d / 2,
      z1 = b.z + b.d / 2;
    const cnt = bi === BLOCKS.length - 1 ? edges - perEdge * (BLOCKS.length - 1) : perEdge;
    // 12 box edges, weighted by length
    const lines: V3[][] = [
      ...[0, b.h].map((y) => rect(x0, z0, x1, z1, y)),
      [[x0, 0, z0], [x0, b.h, z0]],
      [[x1, 0, z0], [x1, b.h, z0]],
      [[x1, 0, z1], [x1, b.h, z1]],
      [[x0, 0, z1], [x0, b.h, z1]],
    ];
    const per = Math.floor(cnt / lines.length);
    lines.forEach((l, li) => pts.push(...alongLine(l, li === lines.length - 1 ? cnt - per * (lines.length - 1) : per, b.acc, r, 0.008)));
  });
  // sparse dots on the lids
  for (let k = 0; k < tops; k++) {
    const b = BLOCKS[Math.floor(r() * BLOCKS.length)];
    pts.push([b.x + (r() - 0.5) * b.w * 0.9, b.h, b.z + (r() - 0.5) * b.d * 0.9, b.acc * 0.6]);
  }
  // buses: Manhattan wires between the stages
  const wire = (a: string, b: string, viaX?: number): V3[] => {
    const A = at(a),
      B = at(b);
    const y = 0.04;
    const mx = viaX ?? (A.x + B.x) / 2;
    return [
      [A.x, y, A.z],
      [mx, y, A.z],
      [mx, y, B.z],
      [B.x, y, B.z],
    ];
  };
  const route = [wire("FETCH", "DECODE"), wire("DECODE", "REG FILE"), wire("REG FILE", "MAC", 0.6), wire("MAC", "ALU", 2.0), wire("ALU", "MEM", 3.6), wire("CTRL", "MAC", -0.6), wire("CTRL", "DECODE", -2.4)];
  const per = Math.floor(buses / route.length);
  route.forEach((w, i) => pts.push(...alongLine(w, i === route.length - 1 ? buses - per * (route.length - 1) : per, 0.6, r, 0.01)));
  // the pulse rides on the lids: fetch → decode → regs → MAC → ALU → MEM
  const order = ["FETCH", "DECODE", "REG FILE", "MAC", "ALU", "MEM"].map(at);
  const path: V3[] = [];
  order.forEach((b, i) => {
    path.push([b.x, b.h + 0.06, b.z]);
    const nx = order[i + 1];
    if (nx) path.push([nx.x, Math.max(b.h, nx.h) + 0.35, (b.z + nx.z) / 2]);
  });
  return {
    pts,
    path,
    labels: BLOCKS.map((b) => ({ text: b.name, pos: [b.x, b.h + 0.42, b.z] as V3, size: 0.3, gold: b.name === "MAC" })),
  };
}

/* ------------------------------------------------------------------ */
/* 03 · 45nm layout: cell rows, M1/M2/M3 routing, vias                  */
/* ------------------------------------------------------------------ */
function layout(n: number, r: () => number) {
  const [cells, m1, m2, m3, vias] = split(n, [0.32, 0.23, 0.23, 0.14, 0.08]);
  const pts: Pt[] = [];
  const X = 4.6,
    Z = 3.0;
  const Y1 = 0.14,
    Y2 = 0.34,
    Y3 = 0.56;
  // standard-cell rows: rectangles of random widths
  const cellRects: V3[][] = [];
  for (let z = -Z; z < Z - 0.3; z += 0.36) {
    let x = -X;
    while (x < X - 0.2) {
      const w = 0.12 + r() * 0.42;
      cellRects.push(rect(x, z, Math.min(X, x + w), z + 0.3, 0));
      x += w + 0.03;
    }
  }
  for (let k = 0; k < cells; k++) {
    const c = cellRects[Math.floor(r() * cellRects.length)];
    pts.push(...alongLine(c, 1, 0, r, 0.004));
  }
  // routing tracks
  const tracks = (count: number, y: number, horizontal: boolean, acc: number, pitch: number) => {
    const lines: V3[][] = [];
    const span = horizontal ? Z : X;
    for (let p = -span + pitch / 2; p < span; p += pitch) {
      if (r() < 0.35) continue;
      let s = -(horizontal ? X : Z);
      const end = horizontal ? X : Z;
      while (s < end) {
        const l = 0.6 + r() * 2.6;
        if (r() < 0.75) lines.push(horizontal ? [[s, y, p], [Math.min(end, s + l), y, p]] : [[p, y, s], [p, y, Math.min(end, s + l)]]);
        s += l + 0.3 + r() * 0.8;
      }
    }
    for (let k = 0; k < count; k++) pts.push(...alongLine(lines[Math.floor(r() * lines.length)], 1, acc, r, 0.004));
    return lines;
  };
  tracks(m1, Y1, true, 0, 0.18);
  tracks(m2, Y2, false, 0.55, 0.24);
  tracks(m3, Y3, true, 0.2, 0.42);
  // vias: short vertical stacks
  const viaPts: V3[] = [];
  for (let k = 0; k < 120; k++) viaPts.push([(r() * 2 - 1) * X * 0.95, 0, (r() * 2 - 1) * Z * 0.95]);
  for (let k = 0; k < vias; k++) {
    const v = viaPts[Math.floor(r() * viaPts.length)];
    pts.push([v[0] + (r() - 0.5) * 0.04, Y1 + r() * (Y3 - Y1), v[2] + (r() - 0.5) * 0.04, 0.85]);
  }
  // the pulse: in on M1, up a via, across on M2, up to M3, out
  const path: V3[] = [
    [-4.4, Y1, -1.62],
    [-1.6, Y1, -1.62],
    [-1.6, Y2, -1.62],
    [-1.6, Y2, 1.26],
    [-1.6, Y3, 1.26],
    [4.4, Y3, 1.26],
  ];
  return {
    pts,
    path,
    labels: [
      { text: "M3", pos: [4.8, Y3 + 0.25, 1.26] as V3, size: 0.28 },
      { text: "M2 · VIA", pos: [-1.6, Y2 + 0.7, 1.26] as V3, size: 0.28 },
      { text: "M1", pos: [-4.8, Y1 + 0.25, -1.62] as V3, size: 0.28 },
      { text: "45 nm", pos: [0, 1.6, -2.8] as V3, size: 0.5, gold: true },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* 04 · FPGA & PCB: the package on a board, traces fanning to the edge  */
/* ------------------------------------------------------------------ */
function board(n: number, r: () => number) {
  const [outline, balls, die, traces, pads] = split(n, [0.08, 0.17, 0.12, 0.5, 0.13]);
  const pts: Pt[] = [];
  const B = 4.4;
  const P = 1.25; // package half-size
  const D = 0.55; // die half-size
  pts.push(...alongLine(rect(-B, -B * 0.72, B, B * 0.72, 0), Math.floor(outline * 0.7), 0.1, r, 0.004));
  for (const [hx, hz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const c: V3[] = [];
    for (let i = 0; i <= 24; i++) c.push([hx * (B - 0.35) + Math.cos((i / 24) * Math.PI * 2) * 0.14, 0, hz * (B * 0.72 - 0.35) + Math.sin((i / 24) * Math.PI * 2) * 0.14]);
    pts.push(...alongLine(c, Math.floor((outline * 0.3) / 4), 0.3, r, 0.003));
  }
  // package: outline + ball grid
  pts.push(...alongLine(rect(-P, -P, P, P, 0.12), Math.floor(balls * 0.2), 0.2, r, 0.003));
  for (let k = 0; k < balls - Math.floor(balls * 0.2); k++) {
    const i = Math.floor(r() * 12),
      j = Math.floor(r() * 12);
    const x = -P + 0.14 + (i / 11) * (2 * P - 0.28);
    const z = -P + 0.14 + (j / 11) * (2 * P - 0.28);
    if (Math.abs(x) < D + 0.1 && Math.abs(z) < D + 0.1) {
      k--;
      continue;
    }
    pts.push([x + (r() - 0.5) * 0.035, 0.12, z + (r() - 0.5) * 0.035, 0.05]);
  }
  // die: dense gold square
  for (let k = 0; k < die; k++) pts.push([(r() * 2 - 1) * D, 0.26 + r() * 0.02, (r() * 2 - 1) * D, 1]);
  // traces: out of each package side, 45° jog, then straight to the edge
  const tr: V3[][] = [];
  const per = 9;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < per; i++) {
      const t = (i - (per - 1) / 2) * 0.24;
      const spread = t * 2.3;
      const len = side % 2 === 0 ? B * 0.72 : B;
      const seg: V3[] = [
        [P, 0.02, t],
        [P + 0.4, 0.02, t],
        [P + 0.4 + Math.abs(spread - t), 0.02, spread],
        [len - 0.2, 0.02, spread],
      ];
      // rotate the right-side template to each side
      const rot = (side * Math.PI) / 2;
      tr.push(seg.map(([x, y, z]) => [x * Math.cos(rot) - z * Math.sin(rot), y, x * Math.sin(rot) + z * Math.cos(rot)] as V3));
    }
  }
  const pt = Math.floor(traces / tr.length);
  tr.forEach((s, i) => pts.push(...alongLine(s, i === tr.length - 1 ? traces - pt * (tr.length - 1) : pt, 0.45, r, 0.006)));
  // edge connector pads on the right edge
  for (let k = 0; k < pads; k++) {
    const i = Math.floor(r() * 16);
    const z = -B * 0.6 + (i / 15) * B * 1.2;
    pts.push([B - 0.2 + (r() - 0.5) * 0.3, 0.02, z + (r() - 0.5) * 0.08, 0.8]);
  }
  const route = tr[Math.floor(per / 2) + 1];
  const path: V3[] = [[0, 0.3, 0], [P * 0.5, 0.2, route[0][2]], ...route];
  return {
    pts,
    path,
    labels: [
      { text: "FPGA", pos: [0, 0.75, 0] as V3, size: 0.42, gold: true },
      { text: "PCB · 4 LAYER", pos: [-B + 1.2, 0.4, B * 0.72 - 0.6] as V3, size: 0.26 },
    ],
  };
}

export function buildLayouts(n: number): Layouts {
  const r = rng("equations-to-silicon");
  const stages = [signal(n, r), rtl(n, r), layout(n, r), board(n, r)];
  const pos: Float32Array[] = [];
  const acc = new Float32Array(n * 4);
  stages.forEach((s, si) => {
    const pts = s.pts.slice(0, n);
    while (pts.length < n) pts.push(pts[Math.floor(r() * pts.length)]);
    // left-to-right order so morphs sweep across the frame
    pts.sort((a, b) => a[0] + a[2] * 0.25 - (b[0] + b[2] * 0.25));
    const arr = new Float32Array(n * 3);
    pts.forEach((p, i) => {
      arr[i * 3] = p[0];
      arr[i * 3 + 1] = p[1];
      arr[i * 3 + 2] = p[2];
      acc[i * 4 + si] = p[3];
    });
    pos.push(arr);
  });
  const rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) rnd[i] = r();
  return { n, pos, acc, rnd, paths: stages.map((s) => s.path), labels: stages.map((s) => s.labels) };
}
