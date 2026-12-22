"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { Coming, WipBanner } from "../wip/Wip";

/*
 * Mk XI · SC-CORDIC, a work-in-progress radar vital-sign demodulator. Built
 * from the user's research proposal (14 Oct 2026). Only the idea is shown:
 * concept animations, the published families and the plan. Theory,
 * algorithm, architecture and results are placeholders until the user sends
 * them. The trackers animated here are a floating-point sketch of the
 * proposal's steps, not the project's model.
 */

const LAMBDA = 5; // mm, 60 GHz
const FS = 100; // slow-time samples per second
const TAU = Math.PI * 2;

/* deterministic noise, so every frame redraws the same past */
const hash = (n: number) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const gauss = (n: number) => Math.sqrt(-2 * Math.log(hash(n) * 0.999 + 0.0005)) * Math.cos(TAU * hash(n + 0.5));

type Motion = "both" | "heart";
const xOf = (t: number, m: Motion) => (m === "heart" ? 0 : 2 * Math.sin(TAU * 0.3 * t)) + 0.3 * Math.sin(TAU * 1.3 * t); // mm
const thetaOf = (x: number) => (4 * Math.PI * x) / LAMBDA;

const f2 = (v: number) => Math.round(v * 100) / 100;

/* ------------------------------------------------------- 01 · signal */

function Signal() {
  const [m, setM] = useState<Motion>("both");
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const x = xOf(t, m);
  const th = thetaOf(x);
  const W = 900;
  const H = 300;

  // I/Q circle
  const cx = 470;
  const cy = 140;
  const R = 92;
  const trail = Array.from({ length: 90 }, (_, k) => {
    const tt = t - k / 60;
    const a = thetaOf(xOf(tt, m));
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)] as const;
  });

  // displacement trace, last 6 s
  const tx0 = 620;
  const tw = 260;
  const trace = Array.from({ length: 121 }, (_, k) => {
    const tt = t - 6 + (k / 120) * 6;
    return `${k ? "L" : "M"}${f2(tx0 + (k / 120) * tw)} ${f2(cy - xOf(tt, m) * 28)}`;
  }).join(" ");

  const chestX = 300 + x * 9;

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="01" kicker="The signal" title="A breath is an angle on a circle">
        <Pills
          id="cordic-motion"
          value={m}
          onChange={setM}
          items={[
            { k: "both", label: "Breathing + heartbeat" },
            { k: "heart", label: "Breath held" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        A 60 GHz radar has a wavelength of about 5 mm. When the chest moves by x, the echo&apos;s phase turns by θ = 4πx/λ, so the radar sample walks around a
        circle in the I/Q plane. Breathing of a few millimetres wraps that circle several times; a heartbeat alone is a ripple of under a radian, a short arc.
        Read the angle, and you have the motion.
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[680px] w-full" role="img" aria-label="Chest motion turned into a rotating point on the I/Q circle">
          {/* radar */}
          <rect x="30" y="105" width="34" height="70" rx="6" fill="#0d0f15" stroke={GOLD} strokeOpacity="0.6" />
          {[0, 1, 2].map((k) => (
            <rect key={k} x="60" y={118 + k * 18} width="6" height="8" fill={GOLD} />
          ))}
          <text x="47" y="200" textAnchor="middle" fontSize="11" fill="#8d8a83">
            radar
          </text>
          {[0, 1, 2, 3].map((k) => {
            const p = (t * 0.9 + k / 4) % 1;
            const r = 20 + p * (chestX - 90);
            return <path key={k} d={`M ${f2(70 + r * 0.42)} ${f2(140 - r * 0.6)} A ${f2(r)} ${f2(r)} 0 0 1 ${f2(70 + r * 0.42)} ${f2(140 + r * 0.6)}`} fill="none" stroke={ICE} strokeOpacity={0.5 * (1 - p)} />;
          })}
          {/* chest */}
          <rect x={f2(chestX)} y="80" width="22" height="120" rx="11" fill={ICE} fillOpacity="0.12" stroke={ICE2} strokeOpacity="0.6" />
          <text x="311" y="225" textAnchor="middle" fontSize="11" fill="#8d8a83">
            chest
          </text>
          <text x="311" y="242" textAnchor="middle" fontSize="11" fill={BONE}>
            x = {x.toFixed(2)} mm
          </text>

          {/* I/Q */}
          <line x1={cx - 120} y1={cy} x2={cx + 120} y2={cy} stroke="#fff" strokeOpacity="0.08" />
          <line x1={cx} y1={cy - 120} x2={cx} y2={cy + 120} stroke="#fff" strokeOpacity="0.08" />
          <circle cx={cx} cy={cy} r={R} fill="none" stroke="#fff" strokeOpacity="0.12" strokeDasharray="3 5" />
          {trail.map(([px, py], k) => (
            <circle key={k} cx={f2(px)} cy={f2(py)} r={2.4} fill={ICE} fillOpacity={0.6 * (1 - k / 90)} />
          ))}
          <line x1={cx} y1={cy} x2={f2(trail[0][0])} y2={f2(trail[0][1])} stroke={GOLD} strokeWidth="1.5" />
          <circle cx={f2(trail[0][0])} cy={f2(trail[0][1])} r="6" fill={GOLD} />
          <text x={cx} y={cy + R + 40} textAnchor="middle" fontSize="11" fill="#8d8a83">
            I/Q plane · θ = {th.toFixed(2)} rad
          </text>
          <text x={cx + 128} y={cy + 4} fontSize="10" fill="#8d8a83">
            I
          </text>
          <text x={cx + 4} y={cy - 124} fontSize="10" fill="#8d8a83">
            Q
          </text>

          {/* trace */}
          <line x1={tx0} y1={cy} x2={tx0 + tw} y2={cy} stroke="#fff" strokeOpacity="0.08" />
          <path d={trace} fill="none" stroke={GOLD} strokeWidth="1.6" />
          <text x={tx0 + tw / 2} y={cy + R + 40} textAnchor="middle" fontSize="11" fill="#8d8a83">
            recovered motion · last 6 s
          </text>
        </svg>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Tag>wavelength ≈ 5 mm</Tag>
        <Tag>4 mm breathing at 0.3 Hz</Tag>
        <Tag>0.3 mm heartbeat at 1.3 Hz</Tag>
        <Tag color={GOLD}>100 samples / s</Tag>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ shared drift */

type Drift = "static" | "slow" | "fast";
const DRIFT_HZ: Record<Drift, number> = { static: 0, slow: 0.04, fast: 0.1 };
const SIGMA = 0.08; // per-component noise, R = 1

/** True clutter centre (R = 1 units). */
const centreOf = (t: number, d: Drift): [number, number] => {
  const f = DRIFT_HZ[d];
  if (!f) return [0.15, -0.1];
  return [0.15 + 1.2 * Math.sin(TAU * f * t), -0.1 + 0.7 * Math.sin(TAU * f * 1.7 * t + 1)];
};
/** Radar sample n (slow time) on the drifting circle. */
const sampleOf = (n: number, d: Drift): [number, number, number] => {
  const t = n / FS;
  const [ccx, ccy] = centreOf(t, d);
  const x = xOf(t, "both");
  const a = thetaOf(x);
  return [ccx + Math.cos(a) + SIGMA * gauss(n), ccy + Math.sin(a) + SIGMA * gauss(n + 1e5), x];
};

/* --------------------------------------------------------- 02 · drift */

function DriftDemo() {
  const [d, setD] = useState<Drift>("fast");
  const [t, setT] = useState(8);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));

  const n1 = Math.floor(t * FS);
  const N = 600;
  const c0 = centreOf(0, d); // calibrated once, at start-up
  const truth: number[] = [];
  const est: number[] = [];
  let prev = 0;
  let acc = 0;
  for (let k = 0; k < N; k++) {
    const [sx, sy, x] = sampleOf(n1 - N + k, d);
    const a = Math.atan2(sy - c0[1], sx - c0[0]);
    if (k) {
      let da = a - prev;
      da -= TAU * Math.round(da / TAU);
      acc += da;
    }
    prev = a;
    truth.push(x);
    est.push((acc * LAMBDA) / (4 * Math.PI));
  }
  const off = truth.reduce((s, v) => s + v, 0) / N - est.reduce((s, v) => s + v, 0) / N;
  const rms = Math.sqrt(est.reduce((s, v, k) => s + (v + off - truth[k]) ** 2, 0) / N);

  const cx = 160;
  const cy = 150;
  const S = 58;
  const pts = Array.from({ length: 150 }, (_, k) => sampleOf(n1 - k, d));
  const [tcx, tcy] = centreOf(n1 / FS, d);
  const path = (arr: number[], o: number) => arr.map((v, k) => `${k ? "L" : "M"}${f2(340 + (k / (N - 1)) * 530)} ${f2(150 - (v + o) * 26)}`).join(" ");

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="02" kicker="The problem" title="The circle's centre won't stay still">
        <Pills
          id="cordic-drift"
          value={d}
          onChange={setD}
          items={[
            { k: "static", label: "Static" },
            { k: "slow", label: "Slow drift" },
            { k: "fast", label: "Fast drift" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The angle is only right if it is measured from the circle&apos;s centre. Furniture, walls, leakage and other moving things add a DC offset that shifts
        that centre, and it drifts when the person or the room moves. Here the centre is measured once at start-up and then trusted. Switch on a drift and
        watch the recovered motion (blue) peel away from the truth (dashed).
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox="0 0 900 300" className="min-w-[680px] w-full" role="img" aria-label="Drifting I/Q centre and the distorted motion it causes">
          <line x1={cx - 140} y1={cy} x2={cx + 140} y2={cy} stroke="#fff" strokeOpacity="0.07" />
          <line x1={cx} y1={cy - 130} x2={cx} y2={cy + 130} stroke="#fff" strokeOpacity="0.07" />
          {pts.map(([px, py], k) => (
            <circle key={k} cx={f2(cx + px * S)} cy={f2(cy - py * S)} r={2.2} fill={ICE} fillOpacity={0.7 * (1 - k / 150)} />
          ))}
          <circle cx={f2(cx + tcx * S)} cy={f2(cy - tcy * S)} r={S} fill="none" stroke={BONE} strokeOpacity="0.25" strokeDasharray="3 4" />
          <circle cx={f2(cx + tcx * S)} cy={f2(cy - tcy * S)} r="5" fill={BONE} />
          <g stroke={GOLD} strokeWidth="2">
            <line x1={f2(cx + c0[0] * S - 7)} y1={f2(cy - c0[1] * S - 7)} x2={f2(cx + c0[0] * S + 7)} y2={f2(cy - c0[1] * S + 7)} />
            <line x1={f2(cx + c0[0] * S - 7)} y1={f2(cy - c0[1] * S + 7)} x2={f2(cx + c0[0] * S + 7)} y2={f2(cy - c0[1] * S - 7)} />
          </g>
          <text x={cx} y="292" textAnchor="middle" fontSize="11" fill="#8d8a83">
            <tspan fill={BONE}>●</tspan> true centre <tspan dx="10" fill={GOLD}>
              ✕
            </tspan>{" "}
            centre used
          </text>

          <line x1="340" y1="150" x2="870" y2="150" stroke="#fff" strokeOpacity="0.07" />
          <path d={path(truth, 0)} fill="none" stroke={BONE} strokeOpacity="0.55" strokeDasharray="4 4" strokeWidth="1.4" />
          <path d={path(est, off)} fill="none" stroke={ICE} strokeWidth="1.6" />
          <text x="605" y="292" textAnchor="middle" fontSize="11" fill="#8d8a83">
            displacement · last 6 s
          </text>
        </svg>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Error in this sketch</p>
          <p className="font-display mt-2 text-[40px] leading-none" style={{ color: rms > 0.25 ? GOLD : ICE }}>
            {rms.toFixed(2)} <span className="text-[18px] text-dust">mm rms</span>
          </p>
        </div>
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6 text-[13.5px] leading-relaxed text-sand">
          {d === "static"
            ? "With a still centre, one calibration at start-up is enough: only noise is left. Now switch on a drift."
            : "The heartbeat is only 0.3 mm. An error of this size buries it, and bends the breathing waveform out of shape. The fix is to keep re-finding the centre, cheaply, sample by sample."}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ 03 · families */

const FAMILIES = [
  {
    k: "Centre fit, then arctangent",
    p: "Park 2007 · Zakrzewski 2014",
    how: "Fits a circle once per block and subtracts the centre.",
    fail: "Biased on short arcs, and blind to a centre that moves inside a block.",
  },
  {
    k: "Differentiate and cross-multiply",
    p: "Extended DACM 2014 · MDACM 2021",
    how: "Needs a calibrated centre first.",
    fail: "Jumps and distortion when the centre is wrong; multipliers and divides.",
  },
  {
    k: "Centre tracking",
    p: "2007 tracker · KFCM 2022 · Ishrak 2023",
    how: "Follows the centre over time with a Kalman filter or threshold-triggered recalibration.",
    fail: "Kalman cost and modelling, thresholds tuned per room, and no hardware reported.",
  },
  {
    k: "Chord methods",
    p: "Lv 2021 · ACAA 2022 · Chen 2023 · Lv 2024",
    how: "Never estimates the centre at all.",
    fail: "Noise-limited at practical sampling rates, and normalized output only.",
  },
];
const NEEDS = ["Follow a moving centre", "Arctangent-level noise", "Absolute displacement", "The hardware of one CORDIC"];

function Families() {
  return (
    <div className={CARD}>
      <CardHead n="03" kicker="The gap" title="Four families, and none does all four things" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Published radar phase demodulators fall into four families. All of them are software methods. A practical vital-sign chip needs all four of the things
        below at once, and no published demodulator offers them together. No FPGA or ASIC demodulator that copes with a drifting centre has been reported.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {FAMILIES.map((f, i) => (
          <motion.div
            key={f.k}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07 }}
            className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6"
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue">{f.p}</p>
            <p className="font-display mt-2 text-[21px] leading-tight text-bone">{f.k}</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-sand">{f.how}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-dust">
              <span className="text-gold">Falls short: </span>
              {f.fail}
            </p>
          </motion.div>
        ))}
      </div>
      <div className="mt-5 rounded-[20px] border border-dashed border-[#E3B062]/40 bg-[#E3B062]/[0.03] p-6">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-gold">SC-CORDIC aims at all four · target</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {NEEDS.map((n) => (
            <p key={n} className="flex items-center gap-2 text-[14px] text-bone">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              {n}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- 04 · tracker */

type Mode = "fixed" | "first" | "second";
const MODES: { k: Mode; label: string; c: string }[] = [
  { k: "fixed", label: "Centre fixed at start", c: "#8d8a83" },
  { k: "first", label: "First-order tracker", c: ICE2 },
  { k: "second", label: "Second-order tracker", c: GOLD },
];
type Trk = { c: [number, number]; u: [number, number]; R: number; prev: number; acc: number; err: number[]; e: number; a: number };
type Sim = { n: number; d: Drift; trk: Record<Mode, Trk>; truth: number[]; trail: [number, number][] };
const HIST = 400;

const newTrk = (): Trk => ({ c: [-0.35, 0.3], u: [0, 0], R: 0.8, prev: 0, acc: 0, err: [], e: 0, a: 0 });
const newSim = (d: Drift): Sim => ({ n: 0, d, trk: { fixed: newTrk(), first: newTrk(), second: newTrk() }, truth: [], trail: [] });

function stepSim(sim: Sim) {
  const [sx, sy, x] = sampleOf(sim.n, sim.d);
  sim.truth.push(x);
  if (sim.truth.length > HIST) sim.truth.shift();
  for (const m of MODES) {
    const k = sim.trk[m.k];
    // 1 · vectoring: radius and angle about the current centre estimate
    const vx = sx - k.c[0];
    const vy = sy - k.c[1];
    const r = Math.hypot(vx, vy);
    const a = Math.atan2(vy, vx);
    if (sim.n) {
      let da = a - k.prev;
      da -= TAU * Math.round(da / TAU);
      k.acc += da;
    }
    k.prev = a;
    k.a = a;
    k.err.push((k.acc * LAMBDA) / (4 * Math.PI));
    if (k.err.length > HIST) k.err.shift();
    if (m.k === "fixed") continue;
    // 2-3 · radial error and radius update
    const e = r - k.R;
    k.e = e;
    k.R += e / 64;
    // 4 · correction vector g = e·e^{jα} (a CORDIC rotation of (e, 0) by α)
    const gx = e * Math.cos(a);
    const gy = e * Math.sin(a);
    // 5 · centre update, gains are powers of two
    if (m.k === "second") {
      k.u[0] += gx / 1024;
      k.u[1] += gy / 1024;
    }
    k.c[0] += k.u[0] + gx / 32;
    k.c[1] += k.u[1] + gy / 32;
  }
  if (sim.n % 4 === 0) {
    sim.trail.push([sim.trk.second.c[0], sim.trk.second.c[1]]);
    if (sim.trail.length > 120) sim.trail.shift();
  }
  sim.n++;
}

type Snap = {
  s: [number, number][];
  tc: [number, number];
  cs: Record<Mode, [number, number]>;
  trail: [number, number][];
  a: number;
  R: number;
  e: number;
  rms: Record<Mode, number>;
  sec: number;
};

function snapOf(sim: Sim): Snap {
  const s = Array.from({ length: Math.min(120, sim.n) }, (_, k) => {
    const [x, y] = sampleOf(sim.n - 1 - k, sim.d);
    return [x, y] as [number, number];
  });
  const rms = {} as Record<Mode, number>;
  const tr = sim.truth;
  const N = tr.length;
  for (const m of MODES) {
    const es = sim.trk[m.k].err;
    if (N < 50) {
      rms[m.k] = 0;
      continue;
    }
    const off = tr.reduce((q, v) => q + v, 0) / N - es.reduce((q, v) => q + v, 0) / N;
    rms[m.k] = Math.sqrt(es.reduce((q, v, i) => q + (v + off - tr[i]) ** 2, 0) / N);
  }
  const sc = sim.trk.second;
  return {
    s,
    tc: centreOf(sim.n / FS, sim.d),
    cs: { fixed: [...sim.trk.fixed.c], first: [...sim.trk.first.c], second: [...sc.c] },
    trail: sim.trail.slice(),
    a: sc.a,
    R: sc.R,
    e: sc.e,
    rms,
    sec: sim.n / FS,
  };
}

function Tracker() {
  const [d, setD] = useState<Drift>("fast");
  const simRef = useRef<Sim | null>(null);
  const [snap, setSnap] = useState<Snap>(() => snapOf(newSim("fast")));
  const ref = useFrameLoop((dt) => {
    const sim = (simRef.current ??= newSim(d));
    const steps = Math.round(dt * FS * 1.5);
    for (let i = 0; i < steps; i++) stepSim(sim);
    setSnap(snapOf(sim));
  });
  const restart = (nd: Drift) => {
    setD(nd);
    const s = newSim(nd);
    simRef.current = s;
    setSnap(snapOf(s));
  };

  const cx = 220;
  const cy = 155;
  const S = 84;
  const P = (p: [number, number]) => [f2(cx + p[0] * S), f2(cy - p[1] * S)] as const;
  const [ex, ey] = P(snap.cs.second);
  const head = snap.s[0];
  const maxR = Math.max(0.3, ...MODES.map((m) => snap.rms[m.k]));

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="04" kicker="The idea · concept" title="Let the CORDIC find its own centre">
        <Pills
          id="cordic-trk"
          value={d}
          onChange={restart}
          items={[
            { k: "static", label: "Static" },
            { k: "slow", label: "Slow drift" },
            { k: "fast", label: "Fast drift" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        SC-CORDIC&apos;s idea: the CORDIC already returns the radius and angle of every sample about its current centre guess. If a sample lands outside the
        circle, the guess is nudged towards it; if inside, away. That nudge is the radial error turned back along the same angle, and a velocity term lets the
        guess keep pace with a steady drift. Every gain is a power of two, so every multiply is a shift. All three trackers below start from the same wrong guess.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox="0 0 440 330" className="min-w-[380px] w-full" role="img" aria-label="Centre trackers following a drifting I/Q circle">
            <line x1={cx - 190} y1={cy} x2={cx + 190} y2={cy} stroke="#fff" strokeOpacity="0.07" />
            <line x1={cx} y1={cy - 150} x2={cx} y2={cy + 150} stroke="#fff" strokeOpacity="0.07" />
            {snap.s.map((p, k) => {
              const [px, py] = P(p);
              return <circle key={k} cx={px} cy={py} r={2.1} fill={ICE} fillOpacity={0.6 * (1 - k / 120)} />;
            })}
            {snap.trail.length > 1 && (
              <path d={snap.trail.map((p, k) => `${k ? "L" : "M"}${P(p)[0]} ${P(p)[1]}`).join(" ")} fill="none" stroke={GOLD} strokeOpacity="0.35" strokeWidth="1.2" />
            )}
            <circle cx={ex} cy={ey} r={f2(snap.R * S)} fill="none" stroke={GOLD} strokeOpacity="0.4" strokeDasharray="3 4" />
            {head && (
              <>
                <line x1={ex} y1={ey} x2={P(head)[0]} y2={P(head)[1]} stroke={GOLD} strokeOpacity="0.8" strokeWidth="1.3" />
                <line
                  x1={f2(ex + Math.cos(snap.a) * snap.R * S)}
                  y1={f2(ey - Math.sin(snap.a) * snap.R * S)}
                  x2={P(head)[0]}
                  y2={P(head)[1]}
                  stroke={BONE}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </>
            )}
            {(() => {
              const [tx, ty] = P(snap.tc);
              return <circle cx={tx} cy={ty} r="5.5" fill={BONE} />;
            })()}
            {MODES.map((m) => {
              const [px, py] = P(snap.cs[m.k]);
              return (
                <g key={m.k} stroke={m.c} strokeWidth="2.2">
                  <line x1={px - 6} y1={py - 6} x2={px + 6} y2={py + 6} />
                  <line x1={px - 6} y1={py + 6} x2={px + 6} y2={py - 6} />
                </g>
              );
            })}
            <text x="16" y="318" fontSize="10.5" fill="#8d8a83">
              <tspan fill={BONE}>●</tspan> true centre · <tspan fill={BONE}>▬</tspan> radial error e · {snap.sec.toFixed(0)} s
            </text>
          </svg>
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Motion error · last 4 s · this sketch</p>
            <div className="mt-4 space-y-4">
              {MODES.map((m) => (
                <div key={m.k}>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 text-sand">
                      <span className="font-mono-tech" style={{ color: m.c }}>
                        ✕
                      </span>
                      {m.label}
                    </span>
                    <span className="font-mono-tech text-[12px] text-bone">{snap.rms[m.k].toFixed(2)} mm</span>
                  </div>
                  <div className="lux-track relative mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (snap.rms[m.k] / maxR) * 100)}%`, background: m.c }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Per sample, from the proposal</p>
            <ol className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-sand">
              <li>
                <span className="text-blue">1</span> Vectoring: radius r and angle α of s − ĉ
              </li>
              <li>
                <span className="text-blue">2</span> Radial error e = r − R̂
              </li>
              <li>
                <span className="text-blue">3</span> Rotation of (e, 0) by α gives the nudge
              </li>
              <li>
                <span className="text-blue">4</span> Centre and velocity updated by shifts (2⁻⁵, 2⁻¹⁰)
              </li>
            </ol>
          </div>
        </div>
      </div>
      <p className="mt-4 text-[12.5px] text-dust">
        A floating-point sketch of the idea, run live in your browser on made-up data. It is not the project&apos;s model, and its numbers are not results.
      </p>
    </div>
  );
}

/* -------------------------------------------------------- 05 · CORDIC */

const ITERS = 12;
const ATAN = Array.from({ length: ITERS }, (_, i) => Math.atan(2 ** -i));
const ANGLES = [0.95, -0.6, 1.3, -1.15, 0.35];

/** All vectors of one vectoring pass and the replayed rotation, for a start angle. */
function cordicPass(ang: number) {
  const L = 0.55;
  let x = L * Math.cos(ang);
  let y = L * Math.sin(ang);
  let z = 0;
  const vec: [number, number][] = [[x, y]];
  const bits: number[] = [];
  for (let i = 0; i < ITERS; i++) {
    const dd = y >= 0 ? -1 : 1;
    [x, y] = [x - dd * y * 2 ** -i, y + dd * x * 2 ** -i];
    z -= dd * ATAN[i];
    bits.push(dd);
    vec.push([x, y]);
  }
  // replay: rotate (e, 0) by +z with the opposite of each stored bit
  let rx = 0.5;
  let ry = 0;
  const rot: [number, number][] = [[rx, ry]];
  for (let i = 0; i < ITERS; i++) {
    const dd = -bits[i];
    [rx, ry] = [rx - dd * ry * 2 ** -i, ry + dd * rx * 2 ** -i];
    rot.push([rx, ry]);
  }
  return { vec, bits, rot, z };
}
const PASSES = ANGLES.map(cordicPass);
const CYCLE = ITERS * 2 + 6; // steps per pass, incl. holds
const CHANNELS = ["1", "16", "64", "256"] as const;
type Ch = (typeof CHANNELS)[number];

function Engine() {
  const [t, setT] = useState(0);
  const [ch, setCh] = useState<Ch>("16");
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const stepAll = Math.floor(t / 0.42);
  const pass = PASSES[Math.floor(stepAll / CYCLE) % PASSES.length];
  const st = stepAll % CYCLE;
  const vi = Math.min(st, ITERS);
  const rotOn = st > ITERS + 2;
  const ri = rotOn ? Math.min(st - ITERS - 3, ITERS) : 0;
  const cx = 200;
  const cy = 170;
  const S = 150;
  const v = pass.vec[vi];
  const zNow = pass.bits.slice(0, vi).reduce((s, dd, i) => s - dd * ATAN[i], 0);
  const rv = pass.rot[ri];
  const nCh = +ch;
  const dots = Math.min(nCh, 64);
  const active = Math.floor(t * 9) % dots;

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="05" kicker="The engine · concept" title="One CORDIC, shifts and adds, many channels" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        A CORDIC finds an angle by rotating a vector towards the x-axis in ever smaller steps of atan(2⁻ⁱ). Each step is a shift and an add, and its direction
        is one bit. SC-CORDIC runs it twice per sample: vectoring gives the angle and radius, then a rotation replays the same direction bits to turn the error
        back along that angle, so the correction needs no angle path of its own.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox="0 0 440 330" className="min-w-[380px] w-full" role="img" aria-label="CORDIC vectoring then rotation by the same direction bits">
            <line x1="40" y1={cy} x2="420" y2={cy} stroke="#fff" strokeOpacity="0.08" />
            <line x1={cx} y1="20" x2={cx} y2="320" stroke="#fff" strokeOpacity="0.08" />
            {pass.vec.slice(0, vi).map((p, k) => (
              <line key={k} x1={cx} y1={cy} x2={f2(cx + p[0] * S)} y2={f2(cy - p[1] * S)} stroke={ICE} strokeOpacity={0.12 + (0.25 * k) / ITERS} />
            ))}
            <line x1={cx} y1={cy} x2={f2(cx + v[0] * S)} y2={f2(cy - v[1] * S)} stroke={ICE} strokeWidth="2.4" />
            <circle cx={f2(cx + v[0] * S)} cy={f2(cy - v[1] * S)} r="5" fill={ICE} />
            {rotOn && (
              <>
                <line x1={cx} y1={cy} x2={f2(cx + rv[0] * S)} y2={f2(cy - rv[1] * S)} stroke={GOLD} strokeWidth="2.4" />
                <circle cx={f2(cx + rv[0] * S)} cy={f2(cy - rv[1] * S)} r="5" fill={GOLD} />
              </>
            )}
            <text x="20" y="30" fontSize="9.5" fill={ICE2}>
              vectoring · step {vi} / {ITERS}
            </text>
            <text x="20" y="48" fontSize="9.5" fill={rotOn ? GOLD : "#55524c"}>
              rotation · step {ri} / {ITERS}
            </text>
            <text x="20" y="312" fontSize="9.5" fill="#8d8a83">
              angle so far {((zNow * 180) / Math.PI).toFixed(1)}° · length grows by K ≈ 1.647
            </text>
          </svg>
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Direction bits, stored once</p>
            <div className="mt-4 grid grid-cols-6 gap-2">
              {pass.bits.map((b, i) => {
                const shown = i < vi;
                const replay = rotOn && i < ri;
                return (
                  <span
                    key={i}
                    className="flex h-9 items-center justify-center rounded-[10px] border font-mono-tech text-[13px]"
                    style={{
                      borderColor: replay ? `${GOLD}aa` : shown ? `${ICE}66` : "rgba(255,255,255,0.08)",
                      color: replay ? GOLD : shown ? ICE2 : "#55524c",
                      background: replay ? `${GOLD}14` : "transparent",
                    }}
                  >
                    {shown ? (b > 0 ? "+" : "−") : "·"}
                  </span>
                );
              })}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-dust">Blue: written by the vectoring. Gold: read back by the rotation.</p>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Channels on one engine</p>
              <Pills id="cordic-ch" value={ch} onChange={setCh} items={CHANNELS.map((c) => ({ k: c, label: c }))} />
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {Array.from({ length: dots }, (_, i) => (
                <span key={i} className="h-3 w-3 rounded-full transition-colors" style={{ background: i === active ? GOLD : `${ICE}33` }} />
              ))}
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-dust">
              Each range bin, antenna or person needs a phase only 20–200 times a second, so one folded engine can take turns across many channels{nCh > 64 ? " (64 of 256 drawn)" : ""}. How far that scales is one of the planned measurements.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- 06 · plan */

const PHASES = [
  { a: "2026-10-19", b: "2026-11-01", k: "Phase 0", d: "Prior-art check and set-up", gate: "G1 · novelty confirmed" },
  { a: "2026-11-02", b: "2026-12-06", k: "Phase 1", d: "Simulation experiments E0–E9", gate: "G2 · beats Lv 2024 and KFCM" },
  { a: "2026-12-07", b: "2027-01-03", k: "Phase 2", d: "RTL design and verification", gate: "G3 · RTL bit-exact on all recordings" },
  { a: "2027-01-04", b: "2027-01-17", k: "Phase 3", d: "FPGA and ASIC results", gate: "" },
  { a: "2027-01-18", b: "2027-02-07", k: "Phase 4", d: "Paper writing", gate: "" },
];
const TODAY = "2026-12-20";

function Plan() {
  const t0 = Date.parse(PHASES[0].a);
  const t1 = Date.parse(PHASES[PHASES.length - 1].b);
  const x = (d: string) => ((Date.parse(d) - t0) / (t1 - t0)) * 100;
  const fmt = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="The plan" title="Sixteen weeks, three gates">
        <Tag color={GOLD}>planned dates</Tag>
      </CardHead>
      <div className="relative mt-12 hidden h-20 md:block">
        {PHASES.map((p, i) => (
          <div
            key={p.k}
            className="absolute top-6 h-2 rounded-full"
            style={{ left: `${x(p.a)}%`, width: `calc(${x(p.b) - x(p.a)}% - 4px)`, background: i % 2 ? `${ICE}55` : `${ICE}33` }}
          />
        ))}
        {PHASES.filter((p) => p.gate).map((p) => (
          <span
            key={p.gate}
            className="absolute top-[22px] h-4 w-4 -translate-x-1/2 rotate-45 border border-blue bg-[#090a0e]"
            style={{ left: `${x(p.b)}%` }}
            title={p.gate}
          />
        ))}
        <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: `${x(TODAY)}%` }}>
          <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-gold">today</span>
          <span className="mx-auto mt-1 block h-8 w-px bg-gold" />
        </div>
      </div>
      <ol className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {PHASES.map((p) => (
          <li key={p.k} className="rounded-[18px] border border-white/[0.07] bg-black/30 px-5 py-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue">
              {p.k} · {fmt(p.a)} – {fmt(p.b)}
            </p>
            <p className="mt-2 text-[13.5px] leading-snug text-sand">{p.d}</p>
            {p.gate && <p className="mt-2 text-[12px] leading-snug text-gold">◇ {p.gate}</p>}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12.5px] text-dust">
        Same tools as CoMPASS: a bit-accurate fixed-point model first, then Vivado on a ZCU104 and Genus and Innovus with GPDK045, with recordings replayed
        on-chip for the demo.
      </p>
    </div>
  );
}

/* ------------------------------------------------------ 07 · coming */

const COMING = [
  { k: "Theory", d: "Why the radial error is the gradient of a geometric circle fit, and how the second-order loop follows a drift without lag." },
  { k: "Algorithm", d: "The final tracker, its gain policy and word lengths, checked against the floating-point reference." },
  { k: "Architecture", d: "The folded CORDIC datapath, its per-channel state memory and the four RTL baselines built next to it." },
  {
    k: "Results",
    d: "Error against noise and drift, breathing and heart rate on real recordings, FPGA resources, ASIC area and power. An early simulation shows 4–23× lower error than the 2024 chord method.",
  },
];
const BASELINES = [
  "Lv et al. · Polar chord accumulation (IEEE TMTT, 2024)",
  "Zhang et al. · KFCM, Kalman filter with adaptive DC offset removal (IEEE TIM, 2022)",
  "Park, Boric-Lubecke, Lubecke · Arctangent demodulation with DC offset compensation (IEEE TMTT, 2007)",
  "Xu, Li, Gu, Mao · MDACM, modified differentiate and cross-multiply (IEEE TMTT, 2021)",
  "Ishrak et al. · Dynamic arctangent centre tracking (IEEE EMBC, 2023)",
  "Benny et al. · FPGA multi-subject vital signs (arXiv, 2025)",
];

/** Visual section for the Mk XI SC-CORDIC mission page (work in progress). */
export function CordicVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering · work in progress</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">The idea behind SC-CORDIC</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          How a radar reads a heartbeat, why a drifting centre breaks it, and how one small engine can keep up, as live animations.
        </p>
      </div>
      <div className="space-y-4">
        <WipBanner>
          This mission is being built right now. Below are animations of the idea and the problem it solves. The theory, the algorithm, the architecture and
          the results will be added here when the work is complete. The only result so far is an early floating-point simulation; every other number is from a
          published paper or a target.
        </WipBanner>
        <Signal />
        <DriftDemo />
        <Families />
        <Tracker />
        <Engine />
        <Plan />
        <Coming n="07" items={COMING} baselines={BASELINES} />
      </div>
    </section>
  );
}
