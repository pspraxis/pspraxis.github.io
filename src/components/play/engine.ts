/**
 * Packet Run: game logic and drawing, no React.
 *
 * A data packet rides up a routing channel of five metal tracks. Each
 * stage ends at a flip-flop, and the packet has to reach it before the
 * clock edge. On the way:
 *  - timing violations (gold blocks) sit on tracks: hitting one costs a
 *    parity bit (life) and stalls the packet,
 *  - crosstalk aggressors flash across two or three tracks: crossing one
 *    while it is lit also costs a bit,
 *  - buffers (triangles) refill drive strength, which powers the boost.
 * Three hits, or a missed clock edge, ends the run.
 */

export const LANES = 5;

export type Phase = "ready" | "playing" | "over";

interface Hazard {
  kind: "violation";
  lane: number;
  y: number;
  hit: boolean;
}
interface Buffer {
  lane: number;
  y: number;
  taken: boolean;
}
interface Crosstalk {
  from: number;
  to: number;
  y: number;
  period: number;
  offset: number;
  hit: boolean;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface GameState {
  phase: Phase;
  stage: number;
  lane: number;
  x: number; // lane position, smoothed (0..LANES-1)
  y: number; // distance travelled within the stage
  length: number; // stage length
  clock: number; // seconds left before the clock edge
  clockTotal: number;
  drive: number; // 0..100 boost energy
  boosting: boolean;
  lives: number;
  stall: number; // seconds of slow-down left
  invuln: number;
  score: number;
  buffers: number;
  hazards: Hazard[];
  pickups: Buffer[];
  xtalk: Crosstalk[];
  sparks: Spark[];
  t: number;
  flash: number;
  banner: { text: string; sub: string; t: number } | null;
  reason: string;
  trail: { x: number; y: number }[];
}

const BASE_SPEED = 330;
const speedFor = (stage: number) => BASE_SPEED + (stage - 1) * 38;

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildStage(g: GameState, seed: number) {
  const r = rand(seed);
  const stage = g.stage;
  g.length = 2600 + (stage - 1) * 420;
  g.clockTotal = (g.length / speedFor(stage)) * Math.max(1.08, 1.3 - stage * 0.03);
  g.clock = g.clockTotal;
  g.y = 0;
  g.hazards = [];
  g.pickups = [];
  g.xtalk = [];
  const gapMin = Math.max(150, 260 - stage * 12);
  const gapMax = gapMin + 120;
  let y = 520;
  let free = new Set([Math.floor(LANES / 2)]);
  let row = 0;
  while (y < g.length - 260) {
    row++;
    const crosstalkRow = stage >= 2 && row % Math.max(3, 6 - Math.floor(stage / 2)) === 0;
    if (crosstalkRow) {
      const span = r() < 0.5 ? 2 : 3;
      const from = Math.floor(r() * (LANES - span + 1));
      g.xtalk.push({ from, to: from + span - 1, y, period: 1.7 - Math.min(0.5, stage * 0.05), offset: r() * 2, hit: false });
    } else {
      // block 1–3 tracks, always leaving one track open that is next to
      // (or on) a track that was open on the previous row
      const n = Math.min(LANES - 2, 1 + Math.floor(r() * (1 + Math.min(2, stage * 0.5))));
      const keep = [...free][Math.floor(r() * free.size)];
      const reach = [keep - 1, keep, keep + 1].filter((l) => l >= 0 && l < LANES);
      const open = reach[Math.floor(r() * reach.length)];
      const lanes = Array.from({ length: LANES }, (_, i) => i).filter((l) => l !== open);
      const blocked: number[] = [];
      while (blocked.length < n && lanes.length) {
        const k = Math.floor(r() * lanes.length);
        blocked.push(lanes.splice(k, 1)[0]);
      }
      blocked.forEach((lane) => g.hazards.push({ kind: "violation", lane, y, hit: false }));
      free = new Set(Array.from({ length: LANES }, (_, i) => i).filter((l) => !blocked.includes(l)));
      if (r() < 0.45) {
        const opts = [...free];
        g.pickups.push({ lane: opts[Math.floor(r() * opts.length)], y: y + 40 + r() * 60, taken: false });
      }
    }
    y += gapMin + r() * (gapMax - gapMin);
  }
}

export function newGame(seed = Date.now()): GameState {
  const g: GameState = {
    phase: "ready",
    stage: 1,
    lane: 2,
    x: 2,
    y: 0,
    length: 0,
    clock: 0,
    clockTotal: 0,
    drive: 60,
    boosting: false,
    lives: 3,
    stall: 0,
    invuln: 0,
    score: 0,
    buffers: 0,
    hazards: [],
    pickups: [],
    xtalk: [],
    sparks: [],
    t: 0,
    flash: 0,
    banner: { text: "Net 01", sub: "Reach the flip-flop before the clock edge", t: 2.2 },
    reason: "",
    trail: [],
  };
  buildStage(g, seed);
  return g;
}

export function move(g: GameState, dir: -1 | 1) {
  if (g.phase !== "playing") return;
  g.lane = Math.max(0, Math.min(LANES - 1, g.lane + dir));
}

export const xtalkLit = (c: Crosstalk, t: number) => ((t + c.offset) % c.period) / c.period > 0.58;
const xtalkWarn = (c: Crosstalk, t: number) => ((t + c.offset) % c.period) / c.period > 0.38;

function burst(g: GameState, x: number, y: number, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 260;
    g.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.5, color });
  }
}

function hurt(g: GameState, why: string) {
  if (g.invuln > 0) return;
  g.lives -= 1;
  g.stall = 0.55;
  g.invuln = 1.1;
  g.flash = 1;
  burst(g, g.x, g.y, "#E3B062", 26);
  if (g.lives <= 0) {
    g.phase = "over";
    g.reason = why;
  }
}

/** Advance the game by dt seconds. `seed` builds the next stage. */
export function step(g: GameState, dt: number, input: { boost: boolean }, seed: number) {
  g.t += dt;
  if (g.banner) {
    g.banner.t -= dt;
    if (g.banner.t <= 0) g.banner = null;
  }
  g.flash = Math.max(0, g.flash - dt * 2.5);
  // sparks
  for (const s of g.sparks) {
    s.x += (s.vx * dt) / 120;
    s.y += s.vy * dt;
    s.vx *= 0.92;
    s.vy *= 0.92;
    s.life -= dt;
  }
  g.sparks = g.sparks.filter((s) => s.life > 0);
  if (g.phase !== "playing") return;

  g.x += (g.lane - g.x) * Math.min(1, dt * 16);
  g.boosting = input.boost && g.drive > 1 && g.stall <= 0;
  if (g.boosting) g.drive = Math.max(0, g.drive - dt * 38);
  else g.drive = Math.min(100, g.drive + dt * 7);
  g.stall = Math.max(0, g.stall - dt);
  g.invuln = Math.max(0, g.invuln - dt);

  const v = speedFor(g.stage) * (g.boosting ? 1.65 : 1) * (g.stall > 0 ? 0.35 : 1);
  const prevY = g.y;
  g.y += v * dt;
  g.score += (v * dt) / 10;
  g.clock -= dt;

  g.trail.push({ x: g.x, y: g.y });
  if (g.trail.length > 26) g.trail.shift();

  const near = (lane: number) => Math.abs(lane - g.x) < 0.42;
  for (const h of g.hazards) {
    if (!h.hit && h.y > prevY - 18 && h.y <= g.y + 18 && near(h.lane)) {
      h.hit = true;
      hurt(g, "Timing violation: three hits corrupted the packet.");
    }
  }
  for (const p of g.pickups) {
    if (!p.taken && Math.abs(p.y - g.y) < 30 && near(p.lane)) {
      p.taken = true;
      g.buffers += 1;
      g.drive = Math.min(100, g.drive + 32);
      g.score += 50;
      burst(g, p.lane, p.y, "#C9DAFE", 14);
    }
  }
  for (const c of g.xtalk) {
    if (!c.hit && Math.abs(c.y - g.y) < 16 && g.x > c.from - 0.42 && g.x < c.to + 0.42 && xtalkLit(c, g.t)) {
      c.hit = true;
      hurt(g, "Crosstalk: a neighbouring net flipped your bits.");
    }
  }

  if (g.phase !== "playing") return;
  if (g.y >= g.length) {
    // latched in time
    const slack = Math.max(0, g.clock);
    const bonus = Math.round(500 + slack * 220 + g.stage * 100);
    g.score += bonus;
    burst(g, g.x, g.y, "#8FB3FF", 40);
    g.stage += 1;
    buildStage(g, seed);
    g.lives = Math.min(3, g.lives + (g.stage % 3 === 1 ? 1 : 0));
    g.banner = { text: `Latched · +${Math.round(slack * 1000)} ps slack`, sub: `Net ${String(g.stage).padStart(2, "0")} · +${bonus} pts`, t: 2.0 };
    g.trail = [];
  } else if (g.clock <= 0) {
    g.phase = "over";
    g.reason = "Setup violation: the clock edge arrived before the packet.";
    g.clock = 0;
  }
}

/* ------------------------------------------------------------------ */
/* Drawing                                                              */
/* ------------------------------------------------------------------ */

const COL = {
  bg: "#020203",
  track: "rgba(143,179,255,0.12)",
  trackHi: "rgba(143,179,255,0.32)",
  m2: "rgba(143,179,255,0.06)",
  ice: "#8FB3FF",
  iceSoft: "#C9DAFE",
  gold: "#E3B062",
  bone: "#F4F3EF",
};

export function draw(ctx: CanvasRenderingContext2D, g: GameState, w: number, h: number, reduced: boolean) {
  const laneW = Math.min(120, (w * 0.86) / LANES);
  const left = w / 2 - (laneW * (LANES - 1)) / 2;
  const scale = h / 900; // world units → px
  const py = h * 0.8; // packet screen y
  const lx = (lane: number) => left + lane * laneW;
  const sy = (y: number) => py - (y - g.y) * scale;

  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, w, h);

  // M2: horizontal straps that scroll by
  ctx.strokeStyle = COL.m2;
  ctx.lineWidth = 1;
  const strap = 60;
  const off = ((g.y * scale) % (strap * scale)) | 0;
  for (let y = -strap * scale + off; y < h; y += strap * scale) {
    ctx.beginPath();
    ctx.moveTo(lx(0) - laneW * 0.7, y);
    ctx.lineTo(lx(LANES - 1) + laneW * 0.7, y);
    ctx.stroke();
  }
  // M1 tracks
  for (let i = 0; i < LANES; i++) {
    ctx.strokeStyle = Math.round(g.x) === i ? COL.trackHi : COL.track;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx(i), 0);
    ctx.lineTo(lx(i), h);
    ctx.stroke();
  }
  // channel walls
  ctx.strokeStyle = "rgba(143,179,255,0.22)";
  ctx.setLineDash([6, 10]);
  ctx.lineDashOffset = -g.y * scale;
  [lx(0) - laneW * 0.7, lx(LANES - 1) + laneW * 0.7].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // the flip-flop at the end of the stage
  const ffY = sy(g.length);
  if (ffY > -120 && ffY < h + 40) drawFlop(ctx, lx(0) - laneW * 0.7, lx(LANES - 1) + laneW * 0.7, ffY, g);

  // crosstalk aggressors
  for (const c of g.xtalk) {
    const y = sy(c.y);
    if (y < -40 || y > h + 40) continue;
    const lit = xtalkLit(c, g.t);
    const warn = xtalkWarn(c, g.t);
    const x0 = lx(c.from) - laneW * 0.4;
    const x1 = lx(c.to) + laneW * 0.4;
    ctx.save();
    ctx.lineWidth = lit ? 3 : 1.5;
    ctx.strokeStyle = lit ? COL.gold : warn ? "rgba(227,176,98,0.55)" : "rgba(227,176,98,0.2)";
    if (lit) {
      ctx.shadowColor = COL.gold;
      ctx.shadowBlur = 18;
    }
    ctx.beginPath();
    const seg = 14;
    for (let x = x0, k = 0; x <= x1; x += seg, k++) {
      const yy = y + (k % 2 ? -7 : 7) * (lit ? 1 : 0.5) + (lit && !reduced ? Math.sin(g.t * 50 + k) * 2 : 0);
      if (k === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = lit ? COL.gold : "rgba(227,176,98,0.5)";
    ctx.font = "500 10px 'IBM Plex Mono', ui-monospace, monospace";
    ctx.fillText(lit ? "XTALK" : "xtalk", x1 + 8, y + 3);
  }

  // timing violations
  for (const hz of g.hazards) {
    const y = sy(hz.y);
    if (y < -40 || y > h + 40) continue;
    const x = lx(hz.lane);
    const s = laneW * 0.56;
    ctx.save();
    ctx.globalAlpha = hz.hit ? 0.25 : 1;
    ctx.strokeStyle = COL.gold;
    ctx.lineWidth = 2;
    ctx.shadowColor = COL.gold;
    ctx.shadowBlur = hz.hit ? 0 : 12;
    ctx.strokeRect(x - s / 2, y - 14, s, 28);
    ctx.shadowBlur = 0;
    // hazard stripes
    ctx.beginPath();
    ctx.rect(x - s / 2, y - 14, s, 28);
    ctx.clip();
    ctx.strokeStyle = "rgba(227,176,98,0.45)";
    ctx.lineWidth = 3;
    for (let k = -s; k < s; k += 10) {
      ctx.beginPath();
      ctx.moveTo(x - s / 2 + k, y + 14);
      ctx.lineTo(x - s / 2 + k + 28, y - 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  // buffers (pickups)
  for (const p of g.pickups) {
    if (p.taken) continue;
    const y = sy(p.y);
    if (y < -40 || y > h + 40) continue;
    const x = lx(p.lane);
    const bob = reduced ? 0 : Math.sin(g.t * 4 + p.y) * 2;
    ctx.save();
    ctx.strokeStyle = COL.iceSoft;
    ctx.lineWidth = 2;
    ctx.shadowColor = COL.ice;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 9 + bob);
    ctx.lineTo(x - 10, y + 9 + bob);
    ctx.lineTo(x + 10, y + bob);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // trail
  for (let i = 1; i < g.trail.length; i++) {
    const a = g.trail[i - 1];
    const b = g.trail[i];
    ctx.strokeStyle = `rgba(143,179,255,${(i / g.trail.length) * 0.5})`;
    ctx.lineWidth = 2 + (i / g.trail.length) * 6;
    ctx.beginPath();
    ctx.moveTo(lx(a.x), sy(a.y));
    ctx.lineTo(lx(b.x), sy(b.y));
    ctx.stroke();
  }

  // the packet
  if (g.phase !== "over" || g.t % 0.3 < 0.15) {
    const x = lx(g.x);
    const blink = g.invuln > 0 && !reduced && Math.floor(g.t * 14) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.shadowColor = g.boosting ? COL.bone : COL.ice;
      ctx.shadowBlur = g.boosting ? 30 : 20;
      ctx.fillStyle = g.boosting ? COL.bone : COL.iceSoft;
      const s = 18;
      ctx.beginPath();
      ctx.roundRect(x - s / 2, py - s / 2, s, s, 3);
      ctx.fill();
      ctx.restore();
      // header bits
      ctx.fillStyle = COL.bg;
      for (let k = 0; k < 3; k++) ctx.fillRect(x - 6 + k * 5, py - 2, 2, 4);
    }
  }

  // sparks
  for (const s of g.sparks) {
    ctx.globalAlpha = Math.max(0, s.life * 1.6);
    ctx.fillStyle = s.color;
    ctx.fillRect(lx(s.x) - 1.5, sy(s.y) - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;

  if (g.flash > 0) {
    ctx.fillStyle = `rgba(227,176,98,${g.flash * 0.07})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawFlop(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, g: GameState) {
  ctx.save();
  ctx.strokeStyle = "#C9DAFE";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#8FB3FF";
  ctx.shadowBlur = 16;
  ctx.strokeRect(x0, y - 34, x1 - x0, 34);
  ctx.shadowBlur = 0;
  // clock triangle on the left edge, pulses as the edge nears
  const urgency = 1 - Math.max(0, g.clock) / Math.max(0.001, g.clockTotal);
  ctx.beginPath();
  ctx.moveTo(x0, y - 26);
  ctx.lineTo(x0 + 12, y - 17);
  ctx.lineTo(x0, y - 8);
  ctx.stroke();
  ctx.fillStyle = `rgba(143,179,255,${0.05 + urgency * 0.12})`;
  ctx.fillRect(x0, y - 34, x1 - x0, 34);
  ctx.fillStyle = "#F4F3EF";
  ctx.font = "600 11px 'IBM Plex Mono', ui-monospace, monospace";
  ctx.fillText("D", x0 + 18, y - 13);
  ctx.fillText("Q", x1 - 24, y - 13);
  ctx.fillStyle = "#C9DAFE";
  ctx.fillText(`DFF · NET ${String(g.stage).padStart(2, "0")}`, (x0 + x1) / 2 - 44, y - 13);
  ctx.restore();
}
