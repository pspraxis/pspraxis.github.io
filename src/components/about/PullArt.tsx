"use client";

/**
 * Illustrations for the "Three gravitational pulls" cards on Event Horizon.
 * Each one acts out the idea in its card text. SVG + Framer Motion,
 * still frames for prefers-reduced-motion.
 */

import React from "react";
import { motion, useReducedMotion } from "framer-motion";

const GOLD = "#E3B062";
const GOLD_SOFT = "#F1D6A6";
const BONE = "rgba(236,224,202,";
const BLUE = "rgba(143,179,255,";
const COPPER = "rgba(214,150,90,";
const MONO = "var(--font-plex-mono), monospace";

/** Opacity keyframes that show a thing only during [a, b] of a looping period (0..1). */
function windowed(a: number, b: number, fade = 0.03) {
  if (a <= 0) return { t: [0, fade, b - fade, b, 1], v: [0, 1, 1, 0, 0] };
  if (b >= 1) return { t: [0, a, a + fade, 1 - fade, 1], v: [0, 0, 1, 1, 0] };
  return { t: [0, a, a + fade, b - fade, b, 1], v: [0, 0, 1, 1, 0, 0] };
}

function Label({ x, y, children, fill = `${BONE}0.6)`, size = 8, anchor = "start" as "start" | "middle" | "end" }: {
  x: number;
  y: number;
  children: React.ReactNode;
  fill?: string;
  size?: number;
  anchor?: "start" | "middle" | "end";
}) {
  return (
    <text x={x} y={y} fontFamily={MONO} fontSize={size} fill={fill} textAnchor={anchor} letterSpacing="0.08em">
      {children}
    </text>
  );
}

/* ================= Space & scale: one zoom from a gate to a galaxy ================= */

const SCALE_PERIOD = 14;
const TICKS = ["nm", "µm", "mm", "m", "km", "AU", "ly"];
const tickX = (i: number) => 22 + i * (276 / 6);
const SCENES = [
  { tick: 0, read: "10⁻⁹ m", name: "45nm CMOS gate" },
  { tick: 2, read: "10⁻² m", name: "silicon die" },
  { tick: 5, read: "10¹¹ m", name: "planetary orbit" },
  { tick: 6, read: "10²¹ m", name: "spiral galaxy" },
];

function seeded(n: number) {
  let s = n * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const GALAXY = (() => {
  const rnd = seeded(7);
  const pts: { x: number; y: number; r: number; o: number }[] = [];
  for (let arm = 0; arm < 2; arm++) {
    for (let k = 0; k < 140; k++) {
      const th = (k / 140) * Math.PI * 3.2;
      const rad = 6 * Math.exp(0.28 * th);
      const jitter = (rnd() - 0.5) * (4 + rad * 0.22);
      const a = th + arm * Math.PI;
      pts.push({
        x: Math.cos(a) * rad + jitter,
        y: Math.sin(a) * rad + (rnd() - 0.5) * (4 + rad * 0.22),
        r: rnd() < 0.08 ? 1.3 : 0.55 + rnd() * 0.5,
        o: 0.35 + rnd() * 0.6,
      });
    }
  }
  for (let k = 0; k < 60; k++) {
    const a = rnd() * Math.PI * 2;
    const rad = rnd() * 12;
    pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad, r: 0.6, o: 0.8 });
  }
  // round so the server and browser print identical numbers (Math.exp/cos
  // can differ in the last digit between engines, which breaks hydration)
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return pts.map((p) => ({ x: r2(p.x), y: r2(p.y), r: r2(p.r), o: r2(p.o) }));
})();

function GateScene() {
  return (
    <g>
      {/* active (diffusion) regions */}
      <rect x={-78} y={-34} width={156} height={26} fill={`${BLUE}0.12)`} stroke={`${BLUE}0.5)`} strokeWidth={0.8} />
      <rect x={-78} y={10} width={156} height={26} fill={`${COPPER}0.12)`} stroke={`${COPPER}0.55)`} strokeWidth={0.8} />
      {/* poly gates */}
      {[-30, 30].map((x) => (
        <rect key={x} x={x - 4} y={-46} width={8} height={94} fill="rgba(227,176,98,0.35)" stroke={GOLD} strokeWidth={0.9} />
      ))}
      {/* contacts + metal */}
      {[-58, 0, 58].map((x) => (
        <g key={x}>
          <rect x={x - 4} y={-25} width={8} height={8} fill={`${BONE}0.75)`} />
          <rect x={x - 4} y={19} width={8} height={8} fill={`${BONE}0.75)`} />
        </g>
      ))}
      <line x1={-86} x2={86} y1={-52} y2={-52} stroke={`${BONE}0.35)`} strokeWidth={3} />
      <line x1={-86} x2={86} y1={54} y2={54} stroke={`${BONE}0.35)`} strokeWidth={3} />
      <Label x={-86} y={-58} size={7}>VDD</Label>
      <Label x={-86} y={66} size={7}>VSS</Label>
      <Label x={-26} y={-2} size={7} fill={GOLD_SOFT}>G</Label>
      {/* gate-length dimension */}
      <path d="M26 -50 L34 -50 M26 -53 V-47 M34 -53 V-47" stroke={GOLD_SOFT} strokeWidth={0.7} />
      <Label x={38} y={-48} size={7} fill={GOLD_SOFT}>L = 45 nm</Label>
    </g>
  );
}

function DieScene() {
  const pads = Array.from({ length: 12 }, (_, i) => -55 + i * 10);
  return (
    <g>
      <rect x={-62} y={-62} width={124} height={124} fill="rgba(12,12,16,0.9)" stroke={GOLD} strokeWidth={1} />
      {pads.map((p) => (
        <g key={p}>
          <rect x={p - 2.5} y={-59} width={5} height={5} fill={`${COPPER}0.7)`} />
          <rect x={p - 2.5} y={54} width={5} height={5} fill={`${COPPER}0.7)`} />
          <rect x={-59} y={p - 2.5} width={5} height={5} fill={`${COPPER}0.7)`} />
          <rect x={54} y={p - 2.5} width={5} height={5} fill={`${COPPER}0.7)`} />
        </g>
      ))}
      {[
        [-46, -46, 40, 34, "CPU"],
        [0, -46, 46, 34, "DSP"],
        [-46, -6, 30, 52, "SRAM"],
        [-10, -6, 56, 24, "NPU"],
        [-10, 24, 56, 22, "IO"],
      ].map(([x, y, w, h, n]) => (
        <g key={n as string}>
          <rect x={x as number} y={y as number} width={w as number} height={h as number} fill={`${BLUE}0.08)`} stroke={`${BONE}0.4)`} strokeWidth={0.6} />
          <Label x={(x as number) + 4} y={(y as number) + 10} size={6.5}>{n}</Label>
        </g>
      ))}
      <Label x={66} y={60} size={7} fill={GOLD_SOFT}>10 mm</Label>
    </g>
  );
}

function OrbitScene({ still }: { still: boolean }) {
  return (
    <g>
      <circle r={26} fill="url(#pa-sun)" />
      <circle r={5} fill="#FFF3D6" />
      <ellipse rx={92} ry={34} fill="none" stroke={`${BONE}0.35)`} strokeWidth={0.8} />
      <ellipse rx={52} ry={19} fill="none" stroke={`${BONE}0.2)`} strokeWidth={0.6} strokeDasharray="2 3" />
      <motion.g
        animate={still ? undefined : { rotate: 360 }}
        transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
        style={{ transformOrigin: "0px 0px" }}
      >
        <g transform="scale(1 0.37)">
          <circle cx={92} cy={0} r={4.5} fill={`${BLUE}0.95)`} transform="scale(1 2.7)" />
        </g>
      </motion.g>
      <circle cx={-92} cy={0} r={4} fill={`${BLUE}0.9)`} />
      <path d="M0 0 L-88 0" stroke={GOLD_SOFT} strokeWidth={0.7} strokeDasharray="3 2" />
      <Label x={-60} y={-6} size={7} fill={GOLD_SOFT}>1 AU</Label>
    </g>
  );
}

function GalaxyScene({ still }: { still: boolean }) {
  return (
    <g transform="scale(1 0.58)">
      <motion.g
        animate={still ? undefined : { rotate: -360 }}
        transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
        style={{ transformOrigin: "0px 0px" }}
      >
        <circle r={22} fill="url(#pa-core)" />
        {GALAXY.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={i % 7 === 0 ? `${BLUE}0.9)` : GOLD_SOFT} opacity={p.o} />
        ))}
      </motion.g>
    </g>
  );
}

export function ScaleZoom() {
  const still = !!useReducedMotion();
  const n = SCENES.length;
  const markerX = SCENES.flatMap((s) => [tickX(s.tick), tickX(s.tick)]);
  const markerT = SCENES.flatMap((_, i) => [i / n + 0.03, (i + 1) / n - 0.03]);
  return (
    <svg viewBox="0 0 320 210" className="h-full w-full overflow-visible" role="img" aria-label="A single zoom out from a 45 nanometre CMOS gate to a silicon die, a planetary orbit and a spiral galaxy, tracked on a logarithmic ruler.">
      <defs>
        <radialGradient id="pa-sun">
          <stop offset="0%" stopColor={GOLD_SOFT} stopOpacity="0.9" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pa-core">
          <stop offset="0%" stopColor="#FFF3D6" stopOpacity="1" />
          <stop offset="40%" stopColor={GOLD} stopOpacity="0.5" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <clipPath id="pa-view">
          <rect x={0} y={0} width={320} height={160} />
        </clipPath>
      </defs>

      {/* viewfinder corners */}
      <path d="M4 14V4H14M306 4H316V14M316 146V156H306M14 156H4V146" fill="none" stroke={`${BONE}0.35)`} strokeWidth={0.8} />

      <g clipPath="url(#pa-view)">
        {SCENES.map((s, i) => {
          const a = i / n;
          const b = (i + 1) / n;
          const op = windowed(a, b, 0.035);
          const Scene = [GateScene, DieScene, OrbitScene, GalaxyScene][i] as React.ComponentType<{ still: boolean }>;
          if (still) {
            return i === 0 ? (
              <g key={s.name} transform="translate(160 80)">
                <Scene still />
              </g>
            ) : null;
          }
          return (
            <g key={s.name} transform="translate(160 80)">
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: op.v, scale: [1.6, 1.6, 1.1, 0.75, 0.4, 0.4] }}
                transition={{
                  duration: SCALE_PERIOD,
                  repeat: Infinity,
                  ease: "linear",
                  opacity: { duration: SCALE_PERIOD, repeat: Infinity, ease: "linear", times: op.t },
                  scale: {
                    duration: SCALE_PERIOD,
                    repeat: Infinity,
                    ease: "linear",
                    times: [0, Math.max(0.0001, a), a + 0.01, b - 0.01, Math.min(b, 0.9999), 1],
                  },
                }}
                style={{ transformOrigin: "0px 0px" }}
              >
                <Scene still={false} />
              </motion.g>
            </g>
          );
        })}
      </g>

      {/* readout */}
      {SCENES.map((s, i) => {
        const op = windowed(i / n, (i + 1) / n, 0.035);
        return (
          <motion.g
            key={s.read}
            initial={{ opacity: still && i === 0 ? 1 : 0 }}
            animate={still ? { opacity: i === 0 ? 1 : 0 } : { opacity: op.v }}
            transition={still ? undefined : { duration: SCALE_PERIOD, repeat: Infinity, ease: "linear", times: op.t }}
          >
            <Label x={16} y={20} size={9} fill={GOLD}>{s.read}</Label>
            <Label x={304} y={20} size={7.5} anchor="end">{s.name.toUpperCase()}</Label>
          </motion.g>
        );
      })}

      {/* logarithmic ruler */}
      <line x1={22} x2={298} y1={182} y2={182} stroke={`${BONE}0.4)`} strokeWidth={0.8} />
      {Array.from({ length: 31 }, (_, k) => 22 + k * 9.2).map((x, k) => (
        <line key={k} x1={x} x2={x} y1={182} y2={k % 5 === 0 ? 177 : 179.5} stroke={`${BONE}0.3)`} strokeWidth={0.6} />
      ))}
      {TICKS.map((t, i) => (
        <g key={t}>
          <line x1={tickX(i)} x2={tickX(i)} y1={176} y2={188} stroke={`${BONE}0.55)`} strokeWidth={0.8} />
          <Label x={tickX(i)} y={202} size={8} anchor="middle">{t}</Label>
        </g>
      ))}
      <motion.g
        initial={{ x: tickX(0) }}
        animate={still ? { x: tickX(0) } : { x: markerX }}
        transition={still ? undefined : { duration: SCALE_PERIOD, repeat: Infinity, ease: "easeInOut", times: markerT.map((t, i) => (i === 0 ? 0 : i === markerT.length - 1 ? 1 : t)) }}
      >
        <path d="M0 172 L-5 165 H5 Z" fill={GOLD} />
        <line x1={0} x2={0} y1={172} y2={188} stroke={GOLD} strokeWidth={1.4} />
      </motion.g>
    </svg>
  );
}

/* ================= Time as a dimension: causality ≡ timing closure ================= */

const T_PERIOD = 4.8;

export function CausalTiming() {
  const still = !!useReducedMotion();
  const loop = (times: number[]) => ({ duration: T_PERIOD, repeat: Infinity, ease: "easeInOut" as const, times });
  // spacetime panel: event A at (78,172), cone at 45 degrees
  const A = { x: 78, y: 172 };
  const B = { x: 100, y: 78 };
  const C = { x: 146, y: 150 };
  // timing panel geometry
  const launch = 186;
  const capture = 276;
  const arrive = 252;
  const clk = `M172 70 H${launch} V48 H231 V70 H${capture} V48 H312`;
  return (
    <svg viewBox="0 0 320 210" className="h-full w-full overflow-visible" role="img" aria-label="Left: a light cone, where an event can only affect what lies inside it. Right: a clock timing diagram, where data launched on one edge must arrive before the next edge. Both are the same rule: a signal has to get there in time.">
      <defs>
        <linearGradient id="pa-cone" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor={GOLD} stopOpacity="0.32" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* ---- spacetime ---- */}
      <Label x={8} y={14} size={7.5} fill={GOLD}>SPACETIME</Label>
      <line x1={A.x} x2={A.x} y1={196} y2={24} stroke={`${BONE}0.25)`} strokeWidth={0.6} />
      <line x1={8} x2={150} y1={A.y} y2={A.y} stroke={`${BONE}0.25)`} strokeWidth={0.6} />
      <Label x={A.x + 4} y={30} size={7}>t</Label>
      <Label x={146} y={A.y + 10} size={7}>x</Label>
      <path d={`M${A.x} ${A.y} L${A.x - 70} ${A.y - 70} V30 H${A.x + 70} V${A.y - 70} Z`} fill="url(#pa-cone)" />
      <path d={`M${A.x - 70} ${A.y - 70} L${A.x} ${A.y} L${A.x + 70} ${A.y - 70}`} fill="none" stroke={GOLD} strokeOpacity={0.7} strokeWidth={1} />
      <Label x={A.x - 66} y={A.y - 76} size={6.5}>c</Label>
      {/* reachable event B */}
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={GOLD_SOFT} strokeWidth={1} strokeDasharray="3 2" />
      {!still && (
        <motion.circle
          r={3}
          fill="#FFF6E4"
          style={{ filter: "drop-shadow(0 0 3px rgba(241,214,166,1))" }}
          animate={{ cx: [A.x, A.x, B.x, B.x], cy: [A.y, A.y, B.y, B.y], opacity: [0, 1, 1, 0] }}
          transition={loop([0, 0.08, 0.5, 0.62])}
        />
      )}
      <motion.circle
        cx={B.x}
        cy={B.y}
        r={4}
        fill={GOLD}
        animate={still ? undefined : { scale: [1, 1, 1.8, 1, 1] }}
        transition={loop([0, 0.48, 0.55, 0.7, 1])}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      />
      <Label x={B.x - 8} y={B.y + 3} size={7} fill={GOLD_SOFT} anchor="end">reachable · B</Label>
      {/* unreachable event C */}
      <line x1={A.x} y1={A.y} x2={C.x} y2={C.y} stroke={`${BONE}0.25)`} strokeWidth={0.7} strokeDasharray="1 3" />
      <path d={`M${C.x - 3} ${C.y - 3} L${C.x + 3} ${C.y + 3} M${C.x + 3} ${C.y - 3} L${C.x - 3} ${C.y + 3}`} stroke={`${BONE}0.55)`} strokeWidth={1} />
      <Label x={C.x + 4} y={C.y + 14} size={6.5} anchor="end">too far · C</Label>
      <circle cx={A.x} cy={A.y} r={3.5} fill="#FFF6E4" />
      <Label x={A.x + 6} y={A.y + 12} size={7}>A</Label>

      {/* equivalence */}
      <Label x={161} y={118} size={13} fill={GOLD} anchor="middle">≡</Label>

      {/* ---- timing diagram ---- */}
      <Label x={176} y={14} size={7.5} fill={GOLD}>SILICON</Label>
      <Label x={176} y={40} size={6.5}>CLK</Label>
      <path d={clk} fill="none" stroke={`${BONE}0.75)`} strokeWidth={1.1} />
      {/* setup window before the capture edge */}
      <rect x={capture - 14} y={80} width={14} height={38} fill={`${BLUE}0.14)`} stroke={`${BLUE}0.45)`} strokeWidth={0.6} />
      <Label x={capture - 7} y={130} size={6} anchor="middle" fill={`${BLUE}0.8)`}>t_su</Label>
      <Label x={176} y={92} size={6.5}>DATA</Label>
      <path
        d={`M172 99 H${launch + 6} L${launch + 12} 88 H${arrive - 6} L${arrive} 99 L${arrive - 6} 110 H${launch + 12} L${launch + 6} 99 M${arrive} 99 H312`}
        fill="none"
        stroke={`${BONE}0.55)`}
        strokeWidth={0.9}
      />
      <path d={`M${launch + 12} 88 L${launch + 6} 99 L${launch + 12} 110 M${arrive - 6} 88 L${arrive} 99 L${arrive - 6} 110`} fill="none" stroke={`${BONE}0.55)`} strokeWidth={0.9} />
      {/* edges */}
      <line x1={launch} x2={launch} y1={40} y2={160} stroke={GOLD} strokeOpacity={0.5} strokeWidth={0.7} strokeDasharray="2 2" />
      <line x1={capture} x2={capture} y1={40} y2={160} stroke={GOLD} strokeOpacity={0.5} strokeWidth={0.7} strokeDasharray="2 2" />
      <Label x={launch} y={172} size={6.5} anchor="middle">launch · A</Label>
      <Label x={capture} y={172} size={6.5} anchor="middle">capture</Label>
      {/* data-path delay bar, grows like the light ray */}
      <line x1={launch} x2={arrive} y1={146} y2={146} stroke={`${BONE}0.15)`} strokeWidth={4} />
      <motion.line
        x1={launch}
        y1={146}
        y2={146}
        stroke={GOLD}
        strokeWidth={4}
        initial={{ x2: still ? arrive : launch }}
        animate={still ? { x2: arrive } : { x2: [launch, launch, arrive, arrive, launch] }}
        transition={still ? undefined : loop([0, 0.08, 0.5, 0.92, 1])}
      />
      <Label x={launch + 2} y={140} size={6.5} fill={GOLD_SOFT}>t_d</Label>
      {/* slack */}
      <path d={`M${arrive} 156 H${capture - 14}`} stroke={GOLD_SOFT} strokeWidth={0.8} />
      <motion.g
        initial={{ opacity: still ? 1 : 0 }}
        animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
        transition={still ? undefined : loop([0, 0.5, 0.56, 0.9, 1])}
      >
        <Label x={312} y={190} size={7.5} fill={GOLD} anchor="end">slack +12 ps · MET</Label>
      </motion.g>
      <Label x={8} y={206} size={7}>|Δx| ≤ c·Δt</Label>
      <Label x={176} y={206} size={7}>t_d + t_su ≤ T_clk</Label>
    </svg>
  );
}

/* ================= The multiverse: what-if branches, one path kept ================= */

const LEVELS = 4;
const ROOT = { x: 160, y: 186 };
const LEVEL_Y = [186, 146, 108, 72, 38];
function nodeX(level: number, j: number) {
  const leafGap = 288 / (2 ** LEVELS - 1);
  const span = leafGap * (2 ** (LEVELS - level));
  return 16 + span * j + (span - leafGap) / 2;
}

function edge(l: number, j: number) {
  const px = l === 1 ? ROOT.x : nodeX(l - 1, j >> 1);
  const py = LEVEL_Y[l - 1];
  const cx = nodeX(l, j);
  const cy = LEVEL_Y[l];
  const my = (py + cy) / 2;
  return { d: `M${px} ${py} C${px} ${my} ${cx} ${my} ${cx} ${cy}`, px, py, cx, cy };
}
function pathTo(leaf: number) {
  let d = "";
  for (let l = 1; l <= LEVELS; l++) {
    const j = leaf >> (LEVELS - l);
    const e = edge(l, j);
    d += l === 1 ? e.d : e.d.replace(/^M[^C]+/, "");
  }
  return d;
}
const ALL_EDGES = Array.from({ length: LEVELS }, (_, i) => i + 1).flatMap((l) => Array.from({ length: 2 ** l }, (_, j) => ({ l, j, ...edge(l, j) })));

const PROBES = [
  { leaf: 1, note: "glitch" },
  { leaf: 4, note: "noise" },
  { leaf: 11, note: "timing" },
  { leaf: 14, note: "power" },
];
const CHOSEN = { leaf: 7, note: "ship it" };
const M_PERIOD = 9;

export function WhatIfTree() {
  const still = !!useReducedMotion();
  const slot = 0.13;
  return (
    <svg viewBox="0 0 320 210" className="h-full w-full overflow-visible" role="img" aria-label="A tree of what-if branches. Several are explored and fail, marked with crosses; one path survives and is drawn in gold.">
      {/* every possible world */}
      {ALL_EDGES.map((e) => (
        <path key={`${e.l}-${e.j}`} d={e.d} fill="none" stroke={`${BONE}0.22)`} strokeWidth={0.8} />
      ))}
      {ALL_EDGES.map((e) => (
        <circle key={`n${e.l}-${e.j}`} cx={e.cx} cy={e.cy} r={e.l === LEVELS ? 2.2 : 1.6} fill="#0b0b0e" stroke={`${BONE}0.45)`} strokeWidth={0.7} />
      ))}
      {/* "what if?" markers at the decision points along the chosen route */}
      {[1, 2, 3].map((l) => {
        const j = CHOSEN.leaf >> (LEVELS - l);
        return <Label key={l} x={nodeX(l, j) + 5} y={LEVEL_Y[l] + 3} size={6} fill={`${BONE}0.45)`}>?</Label>;
      })}

      {/* failed experiments */}
      {PROBES.map((p, i) => {
        const s = 0.04 + i * slot;
        const e = s + slot * 0.75;
        const lx = nodeX(LEVELS, p.leaf);
        const ly = LEVEL_Y[LEVELS];
        return (
          <g key={p.leaf}>
            <motion.path
              d={pathTo(p.leaf)}
              fill="none"
              stroke={`${BLUE}0.85)`}
              strokeWidth={1.2}
              initial={{ pathLength: still ? 1 : 0, opacity: still ? 0.35 : 1 }}
              animate={still ? { pathLength: 1, opacity: 0.35 } : { pathLength: [0, 0, 1, 1, 1, 0], opacity: [1, 1, 1, 0.3, 0.3, 0] }}
              transition={still ? undefined : { duration: M_PERIOD, repeat: Infinity, ease: "easeInOut", times: [0, s, e, e + 0.06, 0.94, 1] }}
            />
            <motion.g
              initial={{ opacity: still ? 1 : 0 }}
              animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
              transition={still ? undefined : { duration: M_PERIOD, repeat: Infinity, ease: "linear", times: [0, e, e + 0.02, 0.94, 1] }}
            >
              <path d={`M${lx - 3.5} ${ly - 3.5} L${lx + 3.5} ${ly + 3.5} M${lx + 3.5} ${ly - 3.5} L${lx - 3.5} ${ly + 3.5}`} stroke={`${BONE}0.8)`} strokeWidth={1.1} />
              <Label x={lx} y={ly - 10} size={6.5} anchor="middle" fill={`${BONE}0.55)`}>{p.note}</Label>
            </motion.g>
          </g>
        );
      })}

      {/* the path that survives */}
      {(() => {
        const s = 0.04 + PROBES.length * slot;
        const e = s + 0.14;
        const lx = nodeX(LEVELS, CHOSEN.leaf);
        const ly = LEVEL_Y[LEVELS];
        return (
          <g>
            <motion.path
              d={pathTo(CHOSEN.leaf)}
              fill="none"
              stroke={GOLD}
              strokeWidth={2}
              style={{ filter: "drop-shadow(0 0 3px rgba(227,176,98,0.8))" }}
              initial={{ pathLength: still ? 1 : 0 }}
              animate={still ? { pathLength: 1 } : { pathLength: [0, 0, 1, 1, 0] }}
              transition={still ? undefined : { duration: M_PERIOD, repeat: Infinity, ease: "easeInOut", times: [0, s, e, 0.94, 1] }}
            />
            <motion.g
              initial={{ opacity: still ? 1 : 0 }}
              animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1, 0] }}
              transition={still ? undefined : { duration: M_PERIOD, repeat: Infinity, ease: "linear", times: [0, e, e + 0.03, 0.94, 1] }}
            >
              <circle cx={lx} cy={ly} r={9} fill="none" stroke={GOLD} strokeOpacity={0.5} strokeWidth={0.8} />
              <circle cx={lx} cy={ly} r={4} fill={GOLD} />
              <Label x={lx} y={ly - 14} size={8} anchor="middle" fill={GOLD}>✓ {CHOSEN.note}</Label>
            </motion.g>
          </g>
        );
      })()}

      {/* the present */}
      <circle cx={ROOT.x} cy={ROOT.y} r={9} fill="none" stroke={GOLD} strokeOpacity={0.35} strokeWidth={0.8} />
      <circle cx={ROOT.x} cy={ROOT.y} r={4} fill="#FFF6E4" />
      <Label x={ROOT.x + 14} y={ROOT.y + 3} size={7}>now · what if?</Label>
      <Label x={8} y={206} size={7.5} fill={GOLD}>2⁴ = 16 WORLDS · 1 KEPT</Label>
    </svg>
  );
}
