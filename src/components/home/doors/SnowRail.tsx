"use client";

import React, { useEffect, useRef } from "react";

/**
 * Door 04 · Stardust, "Who am I?"
 *
 * An original illustrated night valley in a flat, painted, anime-like style:
 * snow-capped peaks with two-tone faces and rock gullies, pine forests,
 * valley mist under a last band of twilight, stars and a small moon. An
 * arched steel bridge spans the valley and an old coal steam train crosses
 * it, its lamp and windows lit, trailing smoke. Snow falls in three depths
 * and the layers shift a little with the pointer.
 *
 * The painting is drawn once per size into layer canvases (Canvas 2D, no
 * images); each frame only composites the layers and draws the moving parts.
 */

const WW = 1600; // world size the scene is composed in
const WH = 900;
const DECK = 468; // bridge deck top (world y)
const MX = 1210; // the moon (world)
const MY = 96;
const MR = 23;

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Jagged ridge through control points (midpoint displacement). */
function ridge(ctrl: Pt[], rough: number, depth: number, r: () => number): Pt[] {
  let pts = ctrl.slice();
  let amp = rough;
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      next.push(pts[i]);
      next.push([(x0 + x1) / 2 + (r() - 0.5) * amp * 0.3, (y0 + y1) / 2 + (r() - 0.5) * amp]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    amp *= 0.55;
  }
  return pts;
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function yAt(pts: Pt[], x: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if ((x >= x0 && x <= x1) || (x <= x0 && x >= x1)) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
  }
  return pts[pts.length - 1][1];
}

type RangeStyle = { rock: string; rockDark: string; snow: string; shade: string; edge: string; snowFrac: number; gullies: number };

/** One mountain range: rock body, snow caps, shaded faces, gullies and a lit edge. */
function paintRange(c: Ctx, ctrl: Pt[], base: number, st: RangeStyle, seed: number) {
  const r = rng(seed);
  const top = ridge(ctrl, 70, 6, r);
  const body = new Path2D();
  body.moveTo(top[0][0], base);
  top.forEach(([x, y]) => body.lineTo(x, y));
  body.lineTo(top[top.length - 1][0], base);
  body.closePath();
  const minY = Math.min(...top.map((p) => p[1]));
  const g = c.createLinearGradient(0, minY, 0, base);
  g.addColorStop(0, st.rock);
  g.addColorStop(1, st.rockDark);
  c.fillStyle = g;
  c.fill(body);
  c.save();
  c.clip(body);
  // snow: down from the ridge to a ragged snow line, deeper on the high parts
  const snow = new Path2D();
  snow.moveTo(top[0][0], top[0][1]);
  top.forEach(([x, y]) => snow.lineTo(x, y));
  for (let i = top.length - 1; i >= 0; i--) {
    const [x, y] = top[i];
    const height = base - y;
    const d = height * st.snowFrac * (0.55 + 0.45 * Math.sin(x * 0.031 + seed) * Math.sin(x * 0.013)) + (r() - 0.3) * 26;
    snow.lineTo(x + (r() - 0.5) * 10, y + Math.max(8, d));
  }
  snow.closePath();
  c.fillStyle = st.snow;
  c.fill(snow);
  // shaded faces: the moon is up to the right, so each peak's left face (back to the previous
  // valley) turns away from it and falls into shadow
  for (let i = 2; i < top.length - 2; i++) {
    const [px, py] = top[i];
    if (!(py < top[i - 1][1] && py < top[i + 1][1] && py < top[i - 2][1] && py < top[i + 2][1])) continue;
    let j = i - 1;
    while (j > 0 && !(top[j][1] > top[j - 1][1] && top[j][1] > top[j + 1][1])) j--;
    let n = i + 1;
    while (n < top.length - 1 && !(top[n][1] > top[n - 1][1] && top[n][1] > top[n + 1][1])) n++;
    // only real peaks get a shadow face, small bumps would only add stripes
    if (Math.min(top[j][1], top[n][1]) - py < 45) continue;
    const h = base - py;
    const p = new Path2D();
    p.moveTo(px, py);
    for (let k = i; k >= j; k--) p.lineTo(top[k][0], top[k][1]);
    p.lineTo(top[j][0], base);
    // a ragged spine from the foot back up to the peak, leaning out to the right
    for (let k = 14; k >= 0; k--) {
      const f = k / 14;
      p.lineTo(px + h * 0.2 * f * f + (r() - 0.5) * 7 * f, py + h * f);
    }
    p.closePath();
    // fade in from the valley so the shadow has no hard vertical edge
    const sg = c.createLinearGradient(top[j][0], 0, top[j][0] + (px - top[j][0]) * 0.45, 0);
    sg.addColorStop(0, hexA(st.shade, 0));
    sg.addColorStop(1, hexA(st.shade, 1));
    c.fillStyle = sg;
    c.globalAlpha = 0.7;
    c.filter = "blur(0.8px)";
    c.fill(p);
    // a soft core shadow just left of the spine
    const cg = c.createLinearGradient(top[j][0], 0, px, 0);
    cg.addColorStop(0, hexA(st.rockDark, 0));
    cg.addColorStop(1, hexA(st.rockDark, 0.2));
    c.globalAlpha = 1;
    c.fillStyle = cg;
    c.fill(p);
    c.filter = "none";
  }
  c.globalAlpha = 1;
  // rock ribs showing through the snow: each starts under the ridge and runs down the fall line,
  // leaving the peak and bending towards vertical as the slope steepens, tapering to nothing
  const peaks = top.filter((p, i) => i > 1 && i < top.length - 2 && p[1] < top[i - 1][1] && p[1] < top[i + 1][1] && p[1] < top[i - 2][1] && p[1] < top[i + 2][1]);
  for (let k = 0; k < st.gullies; k++) {
    const x0 = top[0][0] + r() * (top[top.length - 1][0] - top[0][0]);
    const ry = yAt(top, x0);
    let near = peaks[0] ?? top[0];
    for (const p of peaks) if (Math.abs(p[0] - x0) < Math.abs(near[0] - x0)) near = p;
    const dir = x0 < near[0] ? -1 : 1;
    const depth = (base - ry) * st.snowFrac;
    let x = x0;
    let y = ry + 2 + r() * Math.min(40, depth * 0.3);
    let ang = dir * (0.3 + r() * 0.35);
    const len = Math.min(depth * 0.9, 26 + r() * 110);
    const w0 = 1.2 + r() * 3.2;
    const L: Pt[] = [];
    const Rr: Pt[] = [];
    const steps = 14;
    for (let q = 0; q <= steps; q++) {
      const f = q / steps;
      const w = w0 * Math.sin(Math.PI * Math.min(1, f * 1.6 + 0.08)) * (1 - f * 0.75);
      const nx = Math.cos(ang);
      const ny = -Math.sin(ang);
      L.push([x - nx * w, y - ny * w]);
      Rr.push([x + nx * w, y + ny * w]);
      x += (Math.sin(ang) * len) / steps;
      y += (Math.cos(ang) * len) / steps;
      ang = ang * 0.94 + (r() - 0.5) * 0.08;
    }
    c.fillStyle = st.rockDark;
    c.globalAlpha = (dir < 0 ? 0.75 : 0.5) + r() * 0.25;
    c.beginPath();
    L.forEach(([a, b], q) => (q ? c.lineTo(a, b) : c.moveTo(a, b)));
    for (let q = Rr.length - 1; q >= 0; q--) c.lineTo(Rr[q][0], Rr[q][1]);
    c.closePath();
    c.fill();
    // moonlit snow lip on the sunny side of each rib
    if (dir > 0 && r() < 0.6) {
      c.strokeStyle = st.edge;
      c.globalAlpha = 0.35;
      c.lineWidth = 0.8;
      c.beginPath();
      Rr.slice(1, -3).forEach(([a, b], q) => (q ? c.lineTo(a + 0.8, b) : c.moveTo(a + 0.8, b)));
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  c.restore();
  // moonlit edge, only where the ridge faces the moon (falling to the right)
  c.strokeStyle = st.edge;
  c.lineWidth = 1.4;
  c.globalAlpha = 0.7;
  c.beginPath();
  for (let i = 1; i < top.length; i++) {
    const [x0, y0] = top[i - 1];
    const [x1, y1] = top[i];
    if (y1 > y0) {
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
    }
  }
  c.stroke();
  c.globalAlpha = 1;
  return top;
}

function qb(a: number, b: number, c2: number, u: number) {
  return (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c2;
}

/**
 * A pine: a solid core with tiers of drooping boughs over it, snow lying along the top of each
 * bough in lumps, brighter on the moon's side (right) than on the shadow side.
 */
function pine(c: Ctx, x: number, y: number, h: number, body: string, snow: string | null, lit: string | null, r: () => number) {
  const tiers = 6 + Math.floor(h / 55);
  const w = h * (0.22 + r() * 0.05);
  c.fillStyle = body;
  c.fillRect(x - h * 0.012, y - h * 0.1, h * 0.024, h * 0.12);
  // core, so the boughs never float apart
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x - w * 0.42, y - h * 0.08);
  c.lineTo(x + w * 0.42, y - h * 0.08);
  c.closePath();
  c.fill();
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers;
    const ty = y - h * 0.06 - f * h * 0.9;
    const tw = w * Math.pow(1 - f, 0.95) * (0.88 + r() * 0.22) + h * 0.018;
    const th = (h / tiers) * 1.9;
    const top = ty - th;
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(x, top);
    c.quadraticCurveTo(x - tw * 0.3, ty - th * 0.48, x - tw, ty + th * 0.14);
    const teeth = 6 + Math.floor(tw / 9);
    for (let k = 1; k <= teeth; k++) {
      const u = k / teeth;
      const sag = th * 0.1 * Math.abs(2 * u - 1);
      c.lineTo(x - tw + 2 * tw * (u - 0.5 / teeth), ty - th * (0.02 + r() * 0.05) + sag);
      c.lineTo(x - tw + 2 * tw * u, ty + th * (0.05 + r() * 0.05) + sag);
    }
    c.quadraticCurveTo(x + tw * 0.3, ty - th * 0.48, x, top);
    c.closePath();
    c.fill();
    if (!snow || !lit) continue;
    for (const side of [-1, 1]) {
      if (r() < 0.12) continue;
      const reach = 0.55 + r() * 0.35;
      const x0 = x + side * tw * 0.04;
      const y0 = top + th * 0.08;
      const x1 = x + side * tw * 0.3;
      const y1 = ty - th * 0.46;
      const x2 = x + side * tw * 0.98;
      const y2 = ty + th * 0.1;
      c.fillStyle = side > 0 ? lit : snow;
      c.beginPath();
      c.moveTo(x0, y0);
      const n = 7;
      for (let k = 1; k <= n; k++) {
        const u = (k / n) * reach;
        c.lineTo(qb(x0, x1, x2, u), qb(y0, y1, y2, u) - th * 0.03);
      }
      for (let k = n; k >= 0; k--) {
        const u = (k / n) * reach;
        const lump = th * (0.1 + 0.12 * r()) * Math.sin(Math.PI * Math.min(1, (k / n) * 1.1 + 0.15));
        c.lineTo(qb(x0, x1, x2, u), qb(y0, y1, y2, u) + lump);
      }
      c.closePath();
      c.fill();
    }
  }
}

/** Trees scattered over a slope between the snow line and the base, back to front. */
function forest(c: Ctx, top: Pt[], x0: number, x1: number, below: number, base: number, n: number, hMin: number, hMax: number, body: string, snow: string, lit: string, seed: number) {
  const r = rng(seed);
  const trees: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const yTop = yAt(top, x) + below;
    if (yTop > base) continue;
    const y = yTop + Math.pow(r(), 0.8) * (base - yTop);
    const depth = (y - yTop) / Math.max(1, base - yTop);
    trees.push([x, y, hMin + (hMax - hMin) * (0.4 + depth * 0.6) * (0.7 + r() * 0.5)]);
  }
  trees.sort((a, b) => a[1] - b[1]).forEach(([x, y, h]) => pine(c, x, y, h, body, snow, lit, r));
}

/** Moonlight falling across whatever a layer has painted (keeps the layer's alpha). */
function moonWash(c: Ctx, strength: number, reach = 1150) {
  c.save();
  c.globalCompositeOperation = "source-atop";
  const g = c.createRadialGradient(MX, MY, 0, MX, MY, reach);
  g.addColorStop(0, `rgba(225,233,255,${strength})`);
  g.addColorStop(0.45, `rgba(205,218,255,${strength * 0.4})`);
  g.addColorStop(1, "rgba(205,218,255,0)");
  c.fillStyle = g;
  c.fillRect(-300, -300, WW + 600, WH + 600);
  c.restore();
}

/** Shadow pooling low in a layer, so the foot of things sinks into the dark. */
function footShade(c: Ctx, y0: number, y1: number, a: number) {
  c.save();
  c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(6,10,26,0)");
  g.addColorStop(1, `rgba(6,10,26,${a})`);
  c.fillStyle = g;
  c.fillRect(-300, y0, WW + 600, y1 - y0 + 300);
  c.restore();
}

/** A full moon: limb-darkened disc, soft maria, a few bright craters, and a halo with no edge. */
function paintMoon(c: Ctx) {
  // wide glow in the air, then a tighter bright halo
  const wide = c.createRadialGradient(MX, MY, 0, MX, MY, 520);
  [[0, 0.2], [0.08, 0.12], [0.25, 0.05], [0.55, 0.015], [1, 0]].forEach(([o, a]) => wide.addColorStop(o, `rgba(186,200,245,${a})`));
  c.fillStyle = wide;
  c.fillRect(MX - 520, MY - 520, 1040, 1040);
  const near = c.createRadialGradient(MX, MY, MR * 0.9, MX, MY, MR * 4.2);
  [[0, 0.55], [0.15, 0.22], [0.45, 0.06], [1, 0]].forEach(([o, a]) => near.addColorStop(o, `rgba(240,244,255,${a})`));
  c.fillStyle = near;
  c.fillRect(MX - MR * 5, MY - MR * 5, MR * 10, MR * 10);
  c.save();
  c.beginPath();
  c.arc(MX, MY, MR, 0, Math.PI * 2);
  c.clip();
  const disc = c.createRadialGradient(MX - MR * 0.15, MY - MR * 0.12, 0, MX, MY, MR);
  disc.addColorStop(0, "#fbfaf3");
  disc.addColorStop(0.7, "#efeee6");
  disc.addColorStop(1, "#cdd1db");
  c.fillStyle = disc;
  c.fillRect(MX - MR, MY - MR, MR * 2, MR * 2);
  // maria (the dark plains), soft-edged
  c.filter = "blur(0.9px)";
  const maria: [number, number, number, number, number][] = [
    [-0.32, -0.3, 0.3, 0.24, 0.3],
    [0.14, -0.36, 0.17, 0.15, 0.1],
    [0.3, -0.06, 0.21, 0.17, -0.2],
    [0.58, -0.24, 0.1, 0.085, 0],
    [-0.58, 0.06, 0.24, 0.42, 0.15],
    [-0.12, 0.33, 0.18, 0.11, 0.3],
    [0.33, 0.27, 0.12, 0.1, 0.4],
    [-0.05, -0.08, 0.12, 0.1, 0],
  ];
  const mr = rng(808);
  for (const [dx, dy, rx, ry, rot] of maria) {
    c.fillStyle = `rgba(118,124,146,${0.38 + mr() * 0.14})`;
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.ellipse(MX + (dx + (mr() - 0.5) * rx * 0.6) * MR, MY + (dy + (mr() - 0.5) * ry * 0.6) * MR, rx * MR * (0.6 + mr() * 0.4), ry * MR * (0.6 + mr() * 0.4), rot + mr(), 0, Math.PI * 2);
      c.fill();
    }
  }
  c.filter = "none";
  // fine mottling
  for (let k = 0; k < 140; k++) {
    const a = mr() * Math.PI * 2;
    const d = Math.sqrt(mr()) * MR;
    c.fillStyle = mr() < 0.5 ? "rgba(255,255,250,0.18)" : "rgba(110,116,140,0.14)";
    c.beginPath();
    c.arc(MX + Math.cos(a) * d, MY + Math.sin(a) * d, 0.3 + mr() * 0.9, 0, Math.PI * 2);
    c.fill();
  }
  // Tycho-like bright crater with faint rays, low on the disc
  const tx = MX - 0.12 * MR;
  const ty = MY + 0.62 * MR;
  c.strokeStyle = "rgba(255,255,250,0.22)";
  c.lineWidth = 0.6;
  for (let k = 0; k < 9; k++) {
    const a = mr() * Math.PI * 2;
    c.beginPath();
    c.moveTo(tx, ty);
    c.lineTo(tx + Math.cos(a) * MR * (0.5 + mr() * 0.7), ty + Math.sin(a) * MR * (0.5 + mr() * 0.7));
    c.stroke();
  }
  c.fillStyle = "rgba(255,255,252,0.9)";
  c.beginPath();
  c.arc(tx, ty, 1.1, 0, Math.PI * 2);
  c.fill();
  // limb: a thin brighter rim, the edge of a bright full moon
  c.restore();
  c.strokeStyle = "rgba(255,255,255,0.35)";
  c.lineWidth = 0.8;
  c.beginPath();
  c.arc(MX, MY, MR - 0.4, 0, Math.PI * 2);
  c.stroke();
}

/** Thin high cloud, lit from behind near the moon. */
function paintCloud(c: Ctx) {
  const r = rng(303);
  c.save();
  c.filter = "blur(10px)";
  for (let k = 0; k < 7; k++) {
    const cx = 760 + r() * 760;
    const cy = 150 + r() * 160;
    const d = Math.hypot(cx - MX, cy - MY);
    c.fillStyle = `rgba(190,200,240,${0.05 + Math.max(0, 1 - d / 600) * 0.12})`;
    c.beginPath();
    c.ellipse(cx, cy, 140 + r() * 180, 7 + r() * 9, -0.04 + r() * 0.08, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/* ── Layers ─────────────────────────────────────────────────────────────── */

function paintSky(c: Ctx) {
  const g = c.createLinearGradient(0, 0, 0, WH);
  g.addColorStop(0, "#0b1230");
  g.addColorStop(0.35, "#18234a");
  g.addColorStop(0.55, "#2e3866");
  g.addColorStop(0.64, "#6b5a82");
  g.addColorStop(0.7, "#b77a8c");
  g.addColorStop(0.78, "#2a3560");
  g.addColorStop(1, "#141c38");
  c.fillStyle = g;
  c.fillRect(-200, -200, WW + 400, WH + 400);
  // twilight glow down the valley
  const glow = c.createRadialGradient(800, 560, 10, 800, 560, 520);
  glow.addColorStop(0, "rgba(255,170,160,0.45)");
  glow.addColorStop(0.4, "rgba(200,120,150,0.18)");
  glow.addColorStop(1, "rgba(60,60,120,0)");
  c.fillStyle = glow;
  c.fillRect(-200, -200, WW + 400, WH + 400);
  // stars
  const r = rng(77);
  for (let i = 0; i < 420; i++) {
    const x = r() * WW;
    const y = Math.pow(r(), 1.4) * 480;
    const m = Math.pow(r(), 4);
    c.globalAlpha = 0.25 + m * 0.75;
    c.fillStyle = r() < 0.15 ? "#ffe9c9" : "#e6edff";
    c.beginPath();
    c.arc(x, y, 0.5 + m * 1.6, 0, Math.PI * 2);
    c.fill();
    if (m > 0.55) {
      c.globalAlpha = 0.35;
      c.fillRect(x - 5, y - 0.35, 10, 0.7);
      c.fillRect(x - 0.35, y - 5, 0.7, 10);
    }
  }
  c.globalAlpha = 1;
  paintCloud(c);
  paintMoon(c);
}

function paintFar(c: Ctx) {
  paintRange(
    c,
    [[-120, 420], [90, 360], [260, 395], [430, 330], [600, 400], [760, 352], [905, 392], [1070, 318], [1250, 390], [1420, 340], [1720, 410]],
    600,
    { rock: "#46568a", rockDark: "#384675", snow: "#aebde0", shade: "#7d8dbd", edge: "#e8eeff", snowFrac: 0.55, gullies: 90 },
    11,
  );
  // aerial haze over the far range
  const g = c.createLinearGradient(0, 330, 0, 600);
  g.addColorStop(0, "rgba(70,78,130,0.10)");
  g.addColorStop(1, "rgba(150,120,160,0.55)");
  c.fillStyle = g;
  c.fillRect(-200, 300, WW + 400, 320);
  moonWash(c, 0.18);
}

function paintMid(c: Ctx) {
  const st: RangeStyle = { rock: "#2a3a63", rockDark: "#1a2546", snow: "#d4def0", shade: "#8396c2", edge: "#f4f7ff", snowFrac: 0.42, gullies: 170 };
  const left = paintRange(c, [[-160, 300], [60, 230], [275, 112], [400, 236], [520, 330], [650, 470], [790, 580], [880, 640]], 900, st, 21);
  const right = paintRange(c, [[1760, 280], [1530, 190], [1335, 124], [1210, 250], [1090, 360], [960, 480], [820, 585], [720, 650]], 900, st, 33);
  forest(c, left, -150, 860, 120, 900, 420, 26, 70, "#142041", "#5b6d9c", "#b9c8e6", 41);
  forest(c, right, 740, 1750, 120, 900, 420, 26, 70, "#142041", "#5b6d9c", "#b9c8e6", 43);
  moonWash(c, 0.22);
  // valley floor far below the bridge, lost in haze
  const g = c.createLinearGradient(0, 520, 0, 760);
  g.addColorStop(0, "rgba(120,110,160,0.0)");
  g.addColorStop(0.5, "rgba(120,120,170,0.32)");
  g.addColorStop(1, "rgba(40,52,96,0.6)");
  c.fillStyle = g;
  c.fillRect(-200, 500, WW + 400, 300);
}

/** The deck-arch bridge: girder deck, railing, open steel arch and posts. */
function paintBridge(c: Ctx) {
  const dark = "#121a33";
  const mid = "#1f2b4f";
  const lit = "#6878a8";
  const ax0 = 300;
  const ax1 = 1300;
  const spring = 840;
  const archY = (x: number) => DECK + 34 + (spring - DECK - 34) * Math.pow((x - 800) / ((ax1 - ax0) / 2), 2);
  // piers beyond the arch
  c.fillStyle = dark;
  for (const x of [-20, 140, 1460, 1620]) c.fillRect(x - 9, DECK + 18, 18, 520);
  // posts down to the arch
  for (let x = ax0 + 30; x < ax1 - 20; x += 48) {
    c.fillStyle = mid;
    c.fillRect(x - 4, DECK + 14, 8, archY(x) - DECK - 10);
    c.fillStyle = lit;
    c.globalAlpha = 0.5;
    c.fillRect(x - 4, DECK + 14, 1.5, archY(x) - DECK - 10);
    c.globalAlpha = 1;
  }
  // the arch rib, two lines with lattice between
  c.lineCap = "butt";
  const arc = (off: number, w: number, col: string) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    for (let x = ax0 - 30; x <= ax1 + 30; x += 6) {
      const y = archY(x) + off;
      if (x === ax0 - 30) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  };
  arc(0, 10, mid);
  arc(26, 10, dark);
  c.strokeStyle = dark;
  c.lineWidth = 2.5;
  for (let x = ax0; x < ax1; x += 24) {
    c.beginPath();
    c.moveTo(x, archY(x));
    c.lineTo(x + 24, archY(x + 24) + 26);
    c.stroke();
  }
  arc(-4, 1.6, lit);
  // deck girder + railing
  c.fillStyle = dark;
  c.fillRect(-200, DECK + 4, WW + 400, 22);
  c.fillStyle = mid;
  c.fillRect(-200, DECK, WW + 400, 6);
  c.fillStyle = lit;
  c.fillRect(-200, DECK + 4, WW + 400, 1.6);
  c.fillStyle = dark;
  for (let x = -200; x < WW + 200; x += 22) c.fillRect(x, DECK - 12, 2, 12);
  c.fillRect(-200, DECK - 13, WW + 400, 2.5);
  // a little snow on the deck edge
  c.fillStyle = "rgba(220,230,250,0.55)";
  c.fillRect(-200, DECK + 3, WW + 400, 1.2);
  c.fillRect(-200, DECK - 13.6, WW + 400, 0.9);
  moonWash(c, 0.3, 900);
}

function paintFront(c: Ctx) {
  const r = rng(91);
  // snowy foreground banks rising to both sides: smooth drifts, lit from the right
  const bank = (pts: Pt[], seed: number, litRight: boolean) => {
    const top = ridge(pts, 7, 4, rng(seed));
    const p = new Path2D();
    p.moveTo(top[0][0], WH + 100);
    p.lineTo(top[0][0], top[0][1]);
    for (let i = 1; i < top.length - 1; i++) {
      const mx = (top[i][0] + top[i + 1][0]) / 2;
      const my = (top[i][1] + top[i + 1][1]) / 2;
      p.quadraticCurveTo(top[i][0], top[i][1], mx, my);
    }
    p.lineTo(top[top.length - 1][0], top[top.length - 1][1]);
    p.lineTo(top[top.length - 1][0], WH + 100);
    p.closePath();
    const g = c.createLinearGradient(0, 560, 0, WH);
    g.addColorStop(0, litRight ? "#8193c2" : "#5e6f9e");
    g.addColorStop(0.5, litRight ? "#46578a" : "#34436f");
    g.addColorStop(1, "#141c36");
    c.fillStyle = g;
    c.fill(p);
    c.save();
    c.clip(p);
    // drifts: soft brighter swells along the crest
    c.filter = "blur(6px)";
    c.fillStyle = litRight ? "rgba(200,214,245,0.32)" : "rgba(160,176,215,0.2)";
    for (let i = 2; i < top.length - 2; i += 3) {
      c.beginPath();
      c.ellipse(top[i][0], top[i][1] + 16, 40 + r() * 40, 10 + r() * 8, 0.25 * (litRight ? -1 : 1), 0, Math.PI * 2);
      c.fill();
    }
    c.filter = "none";
    c.restore();
    c.strokeStyle = litRight ? "rgba(235,242,255,0.55)" : "rgba(200,214,245,0.3)";
    c.lineWidth = 1.3;
    c.stroke(p);
    return top;
  };
  const L = bank([[-200, 520], [80, 600], [260, 760], [420, 960]], 5, false);
  const R = bank([[1260, 960], [1410, 760], [1560, 610], [1800, 540]], 7, true);
  // big pines framing the view, kept clear of the bridge's middle
  const big: [number, number, number][] = [];
  for (let i = 0; i < 18; i++) {
    const x = -170 + r() * 410;
    big.push([x, yAt(L, Math.min(400, Math.max(-200, x))) + 40 + r() * 60, 300 + r() * 380]);
  }
  for (let i = 0; i < 18; i++) {
    const x = 1360 + r() * 330;
    big.push([x, yAt(R, Math.min(1800, Math.max(1260, x))) + 40 + r() * 60, 300 + r() * 380]);
  }
  big.sort((a, b) => a[1] - b[1]).forEach(([x, y, h]) => pine(c, x, y, h, "#0a1126", "#24345a", "#4f6496", r));
  // little snowed-over shrubs on the banks
  for (let i = 0; i < 26; i++) {
    const left = i < 13;
    const x = left ? -120 + r() * 420 : 1300 + r() * 420;
    const y = yAt(left ? L : R, x) + 30 + r() * 90;
    pine(c, x, y, 40 + r() * 50, "#0d152c", "#2c3d66", "#6b80b4", r);
  }
  footShade(c, 700, 900, 0.55);
}

/* ── Moving parts ───────────────────────────────────────────────────────── */

/**
 * A billow of coal smoke: a cauliflower of overlapping round lumps. `dark` is the sooty body,
 * the light version is the moonlit top drawn over it, offset up and to the right.
 */
function puffSprite(size: number, seed: number, dark: boolean) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  const s = size / 2;
  const r = rng(seed);
  const lumps: [number, number, number][] = [[0, 0, 0.5]];
  for (let k = 0; k < 9; k++) {
    const a = r() * Math.PI * 2;
    const d = 0.22 + r() * 0.2;
    lumps.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, 0.2 + r() * 0.2]);
  }
  for (const [x, y, rr] of lumps) {
    const cx = s + x * s;
    const cy = s + y * s;
    const g = c.createRadialGradient(cx + rr * s * 0.25, cy - rr * s * 0.3, 0, cx, cy, rr * s);
    if (dark) {
      g.addColorStop(0, "rgba(78,82,100,0.9)");
      g.addColorStop(0.6, "rgba(52,56,74,0.7)");
      g.addColorStop(1, "rgba(40,44,62,0)");
    } else {
      g.addColorStop(0, "rgba(226,232,248,0.9)");
      g.addColorStop(0.5, "rgba(176,188,220,0.55)");
      g.addColorStop(1, "rgba(150,162,200,0)");
    }
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, rr * s, 0, Math.PI * 2);
    c.fill();
  }
  return cv;
}

type Puff = { x: number; y: number; vx: number; vy: number; age: number; life: number; r0: number; rot: number; vr: number; k: number; seed: number };

/** Smoke physics: shot up out of the chimney, slowed by the air, lifted by heat, carried by wind. */
function stepPuffs(puffs: Puff[], dt: number, t: number) {
  const drag = Math.exp(-dt * 1.6);
  for (const p of puffs) {
    p.age += dt;
    p.vx = p.vx * drag + -10 * (1 - drag);
    p.vy = p.vy * drag + -26 * (1 - drag);
    // turbulence: slow swirls that grow as the plume rises
    const turb = 10 + p.age * 6;
    p.x += (p.vx + Math.sin(t * 0.9 + p.seed * 9 + p.y * 0.03) * turb) * dt;
    p.y += (p.vy + Math.cos(t * 0.7 + p.seed * 5 + p.x * 0.02) * turb * 0.5) * dt;
    p.rot += p.vr * dt;
  }
  while (puffs.length && puffs[0].age > puffs[0].life) puffs.shift();
}

function emitPuffs(puffs: Puff[], x: number, y: number, n: number, r: () => number) {
  for (let i = 0; i < n; i++) {
    puffs.push({
      x: x + (r() - 0.5) * 3,
      y: y - r() * 4,
      vx: TRAIN_SPEED * 0.3 + (r() - 0.5) * 34,
      vy: -(95 + r() * 60),
      age: 0,
      life: 5 + r() * 2.5,
      r0: 7 + r() * 5,
      rot: r() * 6.28,
      vr: (r() - 0.5) * 0.5,
      k: Math.floor(r() * 3),
      seed: r(),
    });
  }
}

function drawPuffs(c: Ctx, puffs: Puff[], dark: HTMLCanvasElement[], light: HTMLCanvasElement[]) {
  for (const p of puffs) {
    const a = p.age;
    const rad = (p.r0 + a * 13 + Math.sqrt(a) * 13) * (0.75 + p.seed * 0.5);
    const fade = Math.min(1, a / 0.18) * Math.pow(Math.max(0, 1 - a / p.life), 1.3);
    const thin = 1 / (1 + a * 0.35);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    // sooty body: darkest when fresh
    c.globalAlpha = fade * 0.85 * thin;
    c.drawImage(dark[p.k], -rad, -rad, rad * 2, rad * 2);
    // moonlit top, stronger as the smoke thins out and greys
    c.rotate(-p.rot);
    c.globalAlpha = fade * (0.32 + Math.min(0.35, a * 0.12));
    const lr = rad * 0.82;
    c.drawImage(light[p.k], -lr + rad * 0.14, -lr - rad * 0.16, lr * 2, lr * 2);
    c.restore();
  }
  c.globalAlpha = 1;
}

const TRAIN_SPEED = 92; // world px / s
const CARS = 4;

/** An old coal locomotive, tender and coaches, drawn with its nose at x. */
function drawTrain(c: Ctx, x: number, t: number) {
  const y = DECK - 2;
  const body = "#0f1529";
  const panel = "#18213d";
  const edge = "#7d90c2";
  const warm = "#ffcf86";
  const lx = x - 96;
  // the driving wheels' crank angle
  const crank = x / 9;
  const wheel = (wx: number, wr: number, spokes: number) => {
    c.fillStyle = "#090d1a";
    c.beginPath();
    c.arc(wx, y - wr, wr, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#56668f";
    c.lineWidth = 1;
    c.stroke();
    c.strokeStyle = "#3a4769";
    c.lineWidth = 0.7;
    const a = x / wr;
    c.beginPath();
    for (let k = 0; k < spokes; k++) {
      const aa = a + (k * Math.PI) / spokes;
      c.moveTo(wx + Math.cos(aa) * wr * 0.9, y - wr + Math.sin(aa) * wr * 0.9);
      c.lineTo(wx - Math.cos(aa) * wr * 0.9, y - wr - Math.sin(aa) * wr * 0.9);
    }
    c.stroke();
    c.fillStyle = "#5b6b94";
    c.beginPath();
    c.arc(wx, y - wr, wr * 0.22, 0, Math.PI * 2);
    c.fill();
  };
  // ── lamp: a soft cone of light ahead, and a glow round the lamp
  const lampX = x - 5;
  const lampY = y - 27;
  c.save();
  c.translate(lampX, lampY);
  c.rotate(0.05);
  c.scale(1, 0.2);
  const cone = c.createRadialGradient(0, 0, 0, 0, 0, 300);
  cone.addColorStop(0, "rgba(255,226,170,0.42)");
  cone.addColorStop(0.25, "rgba(255,220,160,0.16)");
  cone.addColorStop(1, "rgba(255,220,160,0)");
  c.fillStyle = cone;
  c.filter = "blur(2px)";
  c.beginPath();
  c.moveTo(0, -40);
  c.lineTo(300, -300);
  c.lineTo(300, 300);
  c.lineTo(0, 40);
  c.closePath();
  c.fill();
  c.filter = "none";
  c.restore();
  // firebox glow spilling from under the cab onto the deck
  const fire = c.createRadialGradient(lx + 14, y - 6, 0, lx + 14, y - 6, 34);
  fire.addColorStop(0, `rgba(255,150,70,${0.32 + 0.08 * Math.sin(t * 11)})`);
  fire.addColorStop(1, "rgba(255,150,70,0)");
  c.fillStyle = fire;
  c.fillRect(lx - 24, y - 40, 76, 50);

  // ── locomotive (nose to the right)
  c.fillStyle = body;
  // frame and running board
  c.fillRect(lx - 2, y - 15, x - lx - 4, 5);
  c.fillStyle = edge;
  c.globalAlpha = 0.6;
  c.fillRect(lx + 28, y - 15, x - lx - 34, 0.9);
  c.globalAlpha = 1;
  // cowcatcher
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(x + 2, y - 1);
  c.lineTo(x - 10, y - 13);
  c.lineTo(x - 10, y - 1);
  c.closePath();
  c.fill();
  c.strokeStyle = "#2a3558";
  c.lineWidth = 0.6;
  for (let k = 0; k < 4; k++) {
    c.beginPath();
    c.moveTo(x - 9 + k * 2.6, y - 12 + k * 2.6);
    c.lineTo(x - 9 + k * 2.6, y - 1);
    c.stroke();
  }
  // boiler with bands, shaded round
  const bg = c.createLinearGradient(0, y - 34, 0, y - 13);
  bg.addColorStop(0, "#2b3760");
  bg.addColorStop(0.35, panel);
  bg.addColorStop(1, "#090d1b");
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(lx + 28, y - 34, 60, 21, 10);
  c.fill();
  c.fillStyle = edge;
  c.globalAlpha = 0.75;
  c.fillRect(lx + 33, y - 33.6, 50, 1.1);
  c.globalAlpha = 0.45;
  for (const bx of [lx + 40, lx + 56, lx + 72]) c.fillRect(bx, y - 33, 1.2, 20);
  c.globalAlpha = 1;
  // handrail
  c.strokeStyle = "#4e5f8c";
  c.lineWidth = 0.6;
  c.beginPath();
  c.moveTo(lx + 30, y - 26);
  c.lineTo(lx + 86, y - 26);
  c.stroke();
  // smokebox front
  c.fillStyle = "#0b1022";
  c.fillRect(x - 10, y - 35, 7, 23);
  c.fillStyle = edge;
  c.globalAlpha = 0.5;
  c.fillRect(x - 10, y - 35, 7, 1);
  c.globalAlpha = 1;
  // chimney (flared lip), sand dome and steam dome
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(lx + 72, y - 33);
  c.lineTo(lx + 73.5, y - 47);
  c.lineTo(lx + 70, y - 51);
  c.lineTo(lx + 84, y - 51);
  c.lineTo(lx + 80.5, y - 47);
  c.lineTo(lx + 82, y - 33);
  c.closePath();
  c.fill();
  c.fillStyle = edge;
  c.globalAlpha = 0.7;
  c.fillRect(lx + 70, y - 51, 14, 1);
  c.globalAlpha = 1;
  c.fillStyle = body;
  for (const [dx, rr] of [[50, 6], [62, 4.5]] as const) {
    c.beginPath();
    c.arc(lx + dx, y - 33, rr, Math.PI, 0);
    c.fill();
    c.strokeStyle = edge;
    c.globalAlpha = 0.55;
    c.lineWidth = 0.8;
    c.beginPath();
    c.arc(lx + dx, y - 33, rr, -Math.PI * 0.7, -Math.PI * 0.15);
    c.stroke();
    c.globalAlpha = 1;
  }
  // whistle wisp of steam on the dome
  // cylinder
  c.fillStyle = "#141b33";
  c.beginPath();
  c.roundRect(lx + 72, y - 18, 16, 9, 2);
  c.fill();
  // cab: roof, window lit by the fire, door
  c.fillStyle = body;
  c.fillRect(lx, y - 46, 30, 36);
  c.beginPath();
  c.moveTo(lx - 4, y - 46);
  c.quadraticCurveTo(lx + 15, y - 53, lx + 34, y - 46);
  c.lineTo(lx + 34, y - 44);
  c.lineTo(lx - 4, y - 44);
  c.closePath();
  c.fill();
  c.strokeStyle = edge;
  c.globalAlpha = 0.75;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(lx - 4, y - 46);
  c.quadraticCurveTo(lx + 15, y - 53, lx + 34, y - 46);
  c.stroke();
  c.globalAlpha = 1;
  const win = c.createLinearGradient(0, y - 40, 0, y - 30);
  win.addColorStop(0, "#ffe2a8");
  win.addColorStop(1, "#f19a4a");
  c.fillStyle = win;
  c.fillRect(lx + 6, y - 40, 15, 10);
  c.fillStyle = body;
  c.fillRect(lx + 13, y - 40, 1.2, 10);
  // wheels: pony truck, three drivers, trailing wheel
  wheel(x - 16, 5.5, 4);
  const drivers = [lx + 34, lx + 50, lx + 66];
  drivers.forEach((wx) => wheel(wx, 8, 6));
  wheel(lx + 10, 5.5, 4);
  // coupling rod linking the drivers, and the main rod back from the cylinder
  const ox = Math.cos(crank) * 4.2;
  const oy = Math.sin(crank) * 4.2;
  c.strokeStyle = "#8a9bc6";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(drivers[0] + ox, y - 8 + oy);
  c.lineTo(drivers[2] + ox, y - 8 + oy);
  c.stroke();
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(lx + 74 + ox * 0.6, y - 13.5);
  c.lineTo(drivers[1] + ox, y - 8 + oy);
  c.stroke();
  // headlamp
  c.fillStyle = "#1b2343";
  c.fillRect(x - 9, y - 31, 6, 8);
  const lg = c.createRadialGradient(lampX, lampY, 0, lampX, lampY, 16);
  lg.addColorStop(0, "rgba(255,245,215,1)");
  lg.addColorStop(0.2, "rgba(255,230,170,0.6)");
  lg.addColorStop(1, "rgba(255,220,160,0)");
  c.fillStyle = lg;
  c.fillRect(lampX - 16, lampY - 16, 32, 32);

  // ── tender, heaped with coal
  const tx = lx - 52;
  c.fillStyle = body;
  c.fillRect(tx, y - 32, 47, 23);
  c.fillStyle = "#05070e";
  c.beginPath();
  c.moveTo(tx + 2, y - 32);
  c.quadraticCurveTo(tx + 14, y - 40, tx + 26, y - 36);
  c.quadraticCurveTo(tx + 36, y - 39, tx + 45, y - 32);
  c.closePath();
  c.fill();
  c.fillStyle = edge;
  c.globalAlpha = 0.65;
  c.fillRect(tx, y - 32, 47, 1);
  c.globalAlpha = 0.3;
  c.fillRect(tx + 2, y - 22, 43, 0.8);
  c.globalAlpha = 1;
  wheel(tx + 9, 5, 4);
  wheel(tx + 21, 5, 4);
  wheel(tx + 38, 5, 4);
  c.fillStyle = "#2a3456";
  c.fillRect(tx + 46, y - 13, 7, 2);

  // ── coaches: arched roofs lit by the moon, framed windows, doors, bogies, couplings
  for (let k = 0; k < CARS; k++) {
    const cx = tx - 6 - (k + 1) * 77;
    const W = 71;
    const cg = c.createLinearGradient(0, y - 38, 0, y - 9);
    cg.addColorStop(0, "#232d52");
    cg.addColorStop(0.3, panel);
    cg.addColorStop(1, "#0a0f1f");
    c.fillStyle = cg;
    c.fillRect(cx, y - 36, W, 27);
    // roof
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(cx - 2, y - 36);
    c.quadraticCurveTo(cx + W / 2, y - 44, cx + W + 2, y - 36);
    c.closePath();
    c.fill();
    c.strokeStyle = edge;
    c.globalAlpha = 0.8;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cx - 2, y - 36);
    c.quadraticCurveTo(cx + W / 2, y - 44, cx + W + 2, y - 36);
    c.stroke();
    c.globalAlpha = 0.35;
    c.fillStyle = edge;
    c.fillRect(cx, y - 17, W, 0.8);
    c.globalAlpha = 1;
    // windows with warm light and a soft spill
    for (let w = 0; w < 6; w++) {
      const wx = cx + 5 + w * 10.4;
      const flick = 0.82 + 0.18 * Math.sin(t * (2 + (w % 3)) + k * 2.3 + w * 1.7);
      c.globalAlpha = flick * 0.18;
      c.fillStyle = warm;
      c.beginPath();
      c.ellipse(wx + 3.5, y - 26, 8, 9, 0, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = flick;
      c.fillStyle = w === 0 || w === 5 ? "#1a2240" : warm;
      c.fillRect(wx, y - 31, 7, 9);
    }
    c.globalAlpha = 1;
    // doors at the ends
    c.fillStyle = "#0d1327";
    c.fillRect(cx + 2, y - 33, 5, 21);
    c.fillRect(cx + W - 7, y - 33, 5, 21);
    // underframe and bogies
    c.fillStyle = "#070a15";
    c.fillRect(cx + 4, y - 10, W - 8, 3);
    wheel(cx + 9, 4.5, 4);
    wheel(cx + 19, 4.5, 4);
    wheel(cx + W - 19, 4.5, 4);
    wheel(cx + W - 9, 4.5, 4);
    c.fillStyle = "#2a3456";
    c.fillRect(cx + W, y - 13, 6, 2);
  }
}

export default function SnowRail({ animate }: { animate: boolean }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let layers: { img: HTMLCanvasElement; f: number }[] = [];
    let W = 0;
    let H = 0;
    let dpr = 1;
    let s = 1;
    let ox = 0;
    let oy = 0;
    const PAD = 40;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    const paint = (fn: (c: Ctx) => void) => {
      const img = document.createElement("canvas");
      img.width = Math.ceil((W + PAD * 2) * dpr);
      img.height = Math.ceil((H + PAD * 2) * dpr);
      const c = img.getContext("2d")!;
      c.setTransform(dpr * s, 0, 0, dpr * s, (PAD + ox) * dpr, (PAD + oy) * dpr);
      fn(c);
      return img;
    };
    const build = () => {
      const rect = cv.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      // cover: fill the box, keep the valley and bridge centred
      s = Math.max(W / WW, H / WH);
      ox = (W - WW * s) / 2;
      oy = (H - WH * s) * 0.55;
      layers = [
        { img: paint(paintSky), f: 0.08 },
        { img: paint(paintFar), f: 0.2 },
        { img: paint(paintMid), f: 0.38 },
        { img: paint(paintBridge), f: 0.55 },
        { img: paint(paintFront), f: 1 },
      ];
    };
    // snow in three depths (screen space, in CSS px)
    const R = rng(5);
    const flakes = Array.from({ length: 260 }, (_, i) => {
      const d = i < 140 ? 0 : i < 220 ? 1 : 2;
      return { x: R(), y: R(), d, ph: R() * 6.28, v: [14, 26, 46][d] * (0.8 + R() * 0.4), sz: [0.7, 1.2, 2.0][d] * (0.8 + R() * 0.5) };
    });
    const puffs: Puff[] = [];
    const pr = rng(9);
    const darkPuff = [0, 1, 2].map((k) => puffSprite(128, 11 + k, true));
    const lightPuff = [0, 1, 2].map((k) => puffSprite(128, 11 + k, false));
    let nextChuff = 0;
    const CYCLE = (WW + 900) / TRAIN_SPEED + 6;
    const noseAt = (tc: number) => -300 + tc * TRAIN_SPEED;
    const chimney = (nose: number) => [nose - 96 + 77, DECK - 2 - 52] as const;
    // smoke runs on its own clock so it keeps drifting while the next train is still away
    const smoke = (t: number, dt: number) => {
      // every chuff since the last frame, each where the chimney was at that moment
      if (nextChuff < t - 1) nextChuff = t - 1;
      while (nextChuff <= t) {
        const nose = noseAt(nextChuff % CYCLE);
        if (nose > -260 && nose < WW + 500) {
          const [cx, cy] = chimney(nose);
          const born = puffs.length;
          emitPuffs(puffs, cx, cy, 3 + Math.floor(pr() * 2), pr);
          stepPuffs(puffs.slice(born), t - nextChuff, nextChuff);
        }
        nextChuff += 0.16 + pr() * 0.06;
      }
      for (let left = dt; left > 1e-4; left -= 1 / 30) stepPuffs(puffs, Math.min(left, 1 / 30), t);
    };
    // still frame: run the smoke for a few seconds behind a train parked mid-bridge
    const STILL_T = 9.5;
    if (!animate) for (let tt = STILL_T - 6; tt < STILL_T; tt += 1 / 30) smoke(tt, 1 / 30);
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const start = last;

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 2.5);
      pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 2.5);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      const off = (f: number) => [(-PAD + -pointer.sx * 22 * f) * dpr, (-PAD + -pointer.sy * 10 * f) * dpr] as const;
      const world = (f: number) => {
        const [dx, dy] = off(f);
        ctx.setTransform(dpr * s, 0, 0, dpr * s, dx + (PAD + ox) * dpr, dy + (PAD + oy) * dpr);
      };
      const drawLayer = (i: number) => {
        const [dx, dy] = off(layers[i].f);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(layers[i].img, dx, dy);
      };
      drawLayer(0);
      drawLayer(1);
      drawLayer(2);
      // mist drifting along the valley behind the bridge
      world(0.45);
      for (let k = 0; k < 3; k++) {
        const mx = ((t * (8 + k * 5) + k * 700) % 2200) - 300;
        const my = 530 + k * 30;
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, 0.16);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 460);
        g.addColorStop(0, "rgba(205,205,240,0.24)");
        g.addColorStop(1, "rgba(205,205,240,0)");
        ctx.fillStyle = g;
        ctx.fillRect(-460, -460, 920, 920);
        ctx.restore();
      }
      // the train crossing, and its smoke
      const tc = animate ? t % CYCLE : STILL_T;
      const nose = noseAt(tc);
      if (animate) smoke(t, dt);
      world(0.55);
      drawPuffs(ctx, puffs, darkPuff, lightPuff);
      drawLayer(3);
      world(0.55);
      drawTrain(ctx, nose, t);
      drawLayer(4);
      // falling snow
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#eef3ff";
      for (const f of flakes) {
        const y = animate ? (f.y * H + t * f.v) % (H + 10) : f.y * H;
        const x = (f.x * W + Math.sin(t * 0.6 + f.ph) * (6 + f.d * 6) - pointer.sx * (4 + f.d * 10) + W) % W;
        ctx.globalAlpha = [0.45, 0.65, 0.85][f.d];
        ctx.beginPath();
        ctx.arc(x, y, f.sz, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (animate && visible) raf = requestAnimationFrame(frame);
    };

    build();
    frame(performance.now());
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        build();
        if (!animate) frame(performance.now());
      }, 150);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(cv);
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (animate) window.addEventListener("pointermove", onMove, { passive: true });
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (animate && visible && !was) {
        last = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rt);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [animate]);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 h-full w-full" />;
}
