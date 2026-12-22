import * as THREE from "three";

/**
 * A die shot, drawn procedurally on a canvas: seal ring, pad ring with I/O
 * cells, SRAM macros, seas of standard cells, an analog corner with spiral
 * inductors, routing channels and the power grid on top. Seeded, so it is
 * the same chip on every visit.
 */

export const DIE_HALF = 4.6; // world half-size of the die
export const PAD_N = 18; // bond pads per side
export const PAD_SPAN = 3.7; // pads run from -PAD_SPAN to +PAD_SPAN along a side
export const PAD_INSET = 4.18; // distance of the pad row from the die centre

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pad centres in world units (die-local XY), side by side. */
export function padPositions(): [number, number][] {
  const out: [number, number][] = [];
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i < PAD_N; i++) {
      const u = -PAD_SPAN + (2 * PAD_SPAN * i) / (PAD_N - 1);
      if (s === 0) out.push([u, PAD_INSET]);
      else if (s === 1) out.push([PAD_INSET, -u]);
      else if (s === 2) out.push([-u, -PAD_INSET]);
      else out.push([-PAD_INSET, u]);
    }
  }
  return out;
}

type Ctx = CanvasRenderingContext2D;

export function makeDieTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d") as Ctx;
  const r = rng(2026);
  const S = size;
  const W = (x: number) => (0.5 + x / (2 * DIE_HALF)) * S; // world → px
  const px = S / 2048; // scale so the design reads the same at any size

  // Silicon base, with a faint large-scale tint variation like real die shots.
  const grad = g.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, "#1b1f29");
  grad.addColorStop(0.5, "#151820");
  grad.addColorStop(1, "#1d1b1a");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);

  // Seal ring: two bright lines with a dark gap, right at the edge.
  g.strokeStyle = "#c7ccd6";
  g.lineWidth = 6 * px;
  g.strokeRect(10 * px, 10 * px, S - 20 * px, S - 20 * px);
  g.strokeStyle = "#8a8f99";
  g.lineWidth = 3 * px;
  g.strokeRect(24 * px, 24 * px, S - 48 * px, S - 48 * px);

  // I/O ring: a band of fine vertical stripes behind the pads.
  const ioIn = W(-PAD_INSET + 0.55);
  const ioOut = W(-PAD_INSET - 0.3);
  g.save();
  for (let s = 0; s < 4; s++) {
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate((s * Math.PI) / 2);
    g.translate(-S / 2, -S / 2);
    const y0 = ioOut;
    const h = ioIn - ioOut;
    for (let x = ioOut; x < S - ioOut; x += 5 * px) {
      const v = 60 + r() * 60;
      g.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      g.fillRect(x, y0, 2.4 * px, h);
    }
    g.restore();
  }
  g.restore();

  // Bond pads: metal squares with a probe mark, and a little ESD block.
  for (const [x, y] of padPositions()) {
    const cx = W(x);
    const cy = W(-y);
    const w = 64 * px;
    g.fillStyle = "#3a3d44";
    g.fillRect(cx - w / 2 - 5 * px, cy - w / 2 - 5 * px, w + 10 * px, w + 10 * px);
    const pg = g.createLinearGradient(cx - w / 2, cy - w / 2, cx + w / 2, cy + w / 2);
    pg.addColorStop(0, "#e9ecf1");
    pg.addColorStop(1, "#9aa0aa");
    g.fillStyle = pg;
    g.fillRect(cx - w / 2, cy - w / 2, w, w);
    g.fillStyle = "rgba(60,60,64,0.35)";
    g.beginPath();
    g.ellipse(cx + (r() - 0.5) * 14 * px, cy + (r() - 0.5) * 14 * px, 9 * px, 5 * px, r() * 3, 0, Math.PI * 2);
    g.fill();
  }

  // Core floorplan: recursive slicing into blocks with routing channels.
  const core = { x: W(-DIE_HALF + 1.05), y: W(-DIE_HALF + 1.05), w: 0, h: 0 };
  core.w = S - 2 * core.x;
  core.h = S - 2 * core.y;
  const blocks: { x: number; y: number; w: number; h: number; depth: number }[] = [];
  const split = (x: number, y: number, w: number, h: number, depth: number) => {
    const ch = 14 * px; // routing channel
    if (depth > 3 || (depth > 1 && r() < 0.28) || w < 220 * px || h < 220 * px) {
      blocks.push({ x, y, w, h, depth });
      return;
    }
    const vertical = w > h ? r() < 0.8 : r() < 0.2;
    const t = 0.3 + r() * 0.4;
    if (vertical) {
      const a = w * t;
      split(x, y, a - ch / 2, h, depth + 1);
      split(x + a + ch / 2, y, w - a - ch / 2, h, depth + 1);
    } else {
      const a = h * t;
      split(x, y, w, a - ch / 2, depth + 1);
      split(x, y + a + ch / 2, w, h - a - ch / 2, depth + 1);
    }
  };
  split(core.x, core.y, core.w, core.h, 0);

  // Routing channels: dense fine lines in the gaps.
  g.fillStyle = "#2a2d35";
  g.fillRect(core.x, core.y, core.w, core.h);
  for (let i = 0; i < 1400; i++) {
    const v = 90 + r() * 90;
    g.fillStyle = `rgba(${v + 20},${v + 10},${v - 10},0.5)`;
    if (r() < 0.5) g.fillRect(core.x + r() * core.w, core.y, 1.2 * px, core.h);
    else g.fillRect(core.x, core.y + r() * core.h, core.w, 1.2 * px);
  }

  blocks.forEach((b, i) => {
    const kind = i === 0 ? "analog" : r() < 0.3 ? "sram" : r() < 0.25 ? "cpu" : "logic";
    if (kind === "sram") drawSram(g, b, r, px);
    else if (kind === "analog") drawAnalog(g, b, r, px);
    else drawLogic(g, b, r, px, kind === "cpu");
    // block outline
    g.strokeStyle = "rgba(210,215,225,0.35)";
    g.lineWidth = 2 * px;
    g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
  });

  // Power grid: wide translucent straps in both directions on top of it all.
  const pitch = 92 * px;
  for (let x = core.x + pitch / 2; x < core.x + core.w; x += pitch) {
    g.fillStyle = "rgba(225,205,170,0.10)";
    g.fillRect(x, core.y, 14 * px, core.h);
  }
  for (let y = core.y + pitch / 2; y < core.y + core.h; y += pitch) {
    g.fillStyle = "rgba(190,205,235,0.08)";
    g.fillRect(core.x, y, core.w, 14 * px);
  }

  // Die mark, small, in a corner, the way real dies are signed.
  g.fillStyle = "rgba(225,230,240,0.75)";
  g.font = `${Math.round(30 * px)}px monospace`;
  g.textBaseline = "bottom";
  g.fillText("PS-01 · 45nm · 2026", core.x + 8 * px, S - W(-DIE_HALF + 0.62));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

type Box = { x: number; y: number; w: number; h: number };

function drawSram(g: Ctx, b: Box, r: () => number, px: number) {
  g.fillStyle = "#20232e";
  g.fillRect(b.x, b.y, b.w, b.h);
  // Decoder strip down the middle and along one edge
  const horiz = b.w > b.h;
  const mid = horiz ? b.x + b.w / 2 : b.y + b.h / 2;
  g.fillStyle = "#4b4f5c";
  if (horiz) g.fillRect(mid - 10 * px, b.y, 20 * px, b.h);
  else g.fillRect(b.x, mid - 10 * px, b.w, 20 * px);
  g.fillRect(b.x, b.y + b.h - 22 * px, b.w, 22 * px);
  // Bit-cell array: a tight regular grid, the shimmering part of a die shot
  const cell = 6 * px;
  const tint = r() < 0.5 ? [150, 165, 200] : [185, 170, 140];
  for (let y = b.y + 4 * px; y < b.y + b.h - 26 * px; y += cell) {
    const a = 0.22 + 0.12 * Math.sin(y * 0.05);
    g.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
    g.fillRect(b.x + 4 * px, y, b.w - 8 * px, cell * 0.45);
  }
  for (let x = b.x + 4 * px; x < b.x + b.w - 4 * px; x += cell * 2) {
    g.fillStyle = "rgba(10,12,18,0.45)";
    g.fillRect(x, b.y + 4 * px, cell * 0.5, b.h - 30 * px);
  }
}

function drawLogic(g: Ctx, b: Box, r: () => number, px: number, cpu: boolean) {
  const base = cpu ? [44, 40, 36] : [30, 33, 41];
  g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  g.fillRect(b.x, b.y, b.w, b.h);
  // Standard-cell rows with random cell widths
  const row = 9 * px;
  for (let y = b.y + 2 * px; y < b.y + b.h - row; y += row) {
    let x = b.x + 2 * px;
    while (x < b.x + b.w - 2 * px) {
      const w = (2 + Math.floor(r() * r() * 9)) * 2.2 * px;
      const v = (cpu ? 95 : 75) + r() * 70;
      const warm = cpu ? 18 : -6;
      g.fillStyle = `rgba(${v + warm},${v},${v - warm + 8},${0.35 + r() * 0.4})`;
      g.fillRect(x, y, Math.min(w, b.x + b.w - 2 * px - x) - 0.8 * px, row - 2 * px);
      x += w;
    }
  }
  // A few hard macros inside bigger blocks (register files, multipliers)
  const n = Math.floor((b.w * b.h) / (300 * 300 * px * px));
  for (let i = 0; i < n; i++) {
    const w = (60 + r() * 120) * px;
    const h = (60 + r() * 120) * px;
    const x = b.x + r() * Math.max(1, b.w - w);
    const y = b.y + r() * Math.max(1, b.h - h);
    g.fillStyle = cpu ? "rgba(120,100,70,0.55)" : "rgba(80,95,130,0.55)";
    g.fillRect(x, y, w, h);
    g.strokeStyle = "rgba(230,230,235,0.4)";
    g.lineWidth = 1.5 * px;
    g.strokeRect(x, y, w, h);
  }
}

function drawAnalog(g: Ctx, b: Box, r: () => number, px: number) {
  g.fillStyle = "#17191f";
  g.fillRect(b.x, b.y, b.w, b.h);
  // Spiral inductors: octagonal spirals in thick top metal
  const n = Math.max(1, Math.floor(Math.min(b.w, b.h) / (230 * px)));
  for (let k = 0; k < n * 2; k++) {
    const R = (70 + r() * 30) * px;
    const cx = b.x + R + 10 * px + r() * Math.max(1, b.w - 2 * R - 20 * px);
    const cy = b.y + R + 10 * px + r() * Math.max(1, b.h - 2 * R - 20 * px);
    g.strokeStyle = "rgba(226,190,130,0.85)";
    g.lineWidth = 7 * px;
    for (let t = 0; t < 4; t++) {
      const rr = R - t * 15 * px;
      g.beginPath();
      for (let a = 0; a <= 8; a++) {
        const ang = (a / 8) * Math.PI * 2 + Math.PI / 8;
        const x = cx + Math.cos(ang) * rr;
        const y = cy + Math.sin(ang) * rr;
        if (a === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  // MIM capacitor array: a checkerboard
  const cs = 18 * px;
  for (let y = b.y + b.h * 0.62; y < b.y + b.h - cs; y += cs) {
    for (let x = b.x + 8 * px; x < b.x + b.w * 0.5; x += cs) {
      g.fillStyle = ((x + y) / cs) % 2 < 1 ? "rgba(140,160,200,0.45)" : "rgba(90,100,125,0.45)";
      g.fillRect(x, y, cs - 2 * px, cs - 2 * px);
    }
  }
}

/**
 * The package substrate around the die: near-black glass with gold traces
 * fanning out from the bond fingers to rows of vias, corner fiducials and a
 * pin-1 mark. Its outer edge fades into the dark (alpha), so there is no hard
 * square boundary, and the cavity under the die is left open.
 */
export const SUB_HALF = 13;
export const CAVITY_HALF = DIE_HALF + 0.75;
export const FINGER_R = CAVITY_HALF + 1.25;

export function makeSubstrateTexture(size: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d") as Ctx;
  const S = size;
  const r = rng(77);
  const W = (x: number) => (0.5 + x / (2 * SUB_HALF)) * S;
  const px = S / 2048;

  g.fillStyle = "#07080b";
  g.fillRect(0, 0, S, S);
  // faint build-up layer texture
  for (let i = 0; i < 2600; i++) {
    const v = 12 + r() * 16;
    g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.5)`;
    g.fillRect(r() * S, r() * S, (2 + r() * 8) * px, (2 + r() * 8) * px);
  }

  // Traces: from each finger outward, with a 45° jog, ending in a via.
  const pads = padPositions();
  g.lineCap = "round";
  for (const [x, y] of pads) {
    const topBottom = Math.abs(y) >= Math.abs(x);
    const fx = topBottom ? x * 1.32 : Math.sign(x) * FINGER_R;
    const fy = topBottom ? Math.sign(y) * FINGER_R : y * 1.32;
    const ox = topBottom ? fx : fx + Math.sign(fx) * 0.7;
    const oy = topBottom ? fy + Math.sign(fy) * 0.7 : fy;
    const reach = 2.2 + r() * 3.6;
    const jog = (r() - 0.5) * 2.4;
    const p1 = topBottom ? [ox, oy + Math.sign(oy) * reach * 0.45] : [ox + Math.sign(ox) * reach * 0.45, oy];
    const p2 = topBottom ? [p1[0] + jog, p1[1] + Math.sign(oy) * Math.abs(jog)] : [p1[0] + Math.sign(ox) * Math.abs(jog), p1[1] + jog];
    const p3 = topBottom ? [p2[0], p2[1] + Math.sign(oy) * reach * 0.55] : [p2[0] + Math.sign(ox) * reach * 0.55, p2[1]];
    g.strokeStyle = "rgba(227,176,98,0.75)";
    g.lineWidth = 7 * px;
    g.beginPath();
    g.moveTo(W(ox), W(-oy));
    g.lineTo(W(p1[0]), W(-p1[1]));
    g.lineTo(W(p2[0]), W(-p2[1]));
    g.lineTo(W(p3[0]), W(-p3[1]));
    g.stroke();
    g.fillStyle = "#e9c48a";
    g.beginPath();
    g.arc(W(p3[0]), W(-p3[1]), 13 * px, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#07080b";
    g.beginPath();
    g.arc(W(p3[0]), W(-p3[1]), 5 * px, 0, Math.PI * 2);
    g.fill();
  }

  // Power ring: two thin gold rings just outside the fingers
  g.strokeStyle = "rgba(227,176,98,0.55)";
  for (const k of [FINGER_R + 1.0, FINGER_R + 1.25]) {
    g.lineWidth = (k === FINGER_R + 1.0 ? 10 : 4) * px;
    g.strokeRect(W(-k), W(-k), W(k) - W(-k), W(k) - W(-k));
  }

  // Corner fiducials and the pin-1 dot
  const fid = SUB_HALF * 0.66;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.strokeStyle = "rgba(201,218,254,0.7)";
    g.lineWidth = 4 * px;
    g.beginPath();
    g.arc(W(sx * fid), W(-sy * fid), 22 * px, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "rgba(201,218,254,0.85)";
    g.beginPath();
    g.arc(W(sx * fid), W(-sy * fid), 8 * px, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#e3b062";
  g.beginPath();
  g.moveTo(W(-fid + 1.2), W(-fid - 0.2));
  g.lineTo(W(-fid + 2.2), W(-fid - 0.2));
  g.lineTo(W(-fid + 1.2), W(-fid - 1.2));
  g.closePath();
  g.fill();

  // Alpha: open cavity, and a soft fade into the dark at the outer edge.
  const img = g.getImageData(0, 0, S, S);
  const d = img.data;
  for (let j = 0; j < S; j++) {
    const wy = (0.5 - (j + 0.5) / S) * 2 * SUB_HALF;
    for (let i = 0; i < S; i++) {
      const wx = ((i + 0.5) / S - 0.5) * 2 * SUB_HALF;
      const m = Math.max(Math.abs(wx), Math.abs(wy));
      const rr = Math.hypot(wx, wy);
      let a = 1;
      if (m < CAVITY_HALF) a = 0;
      a *= 1 - Math.min(1, Math.max(0, (rr - SUB_HALF * 0.62) / (SUB_HALF * 0.36)));
      d[(j * S + i) * 4 + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
