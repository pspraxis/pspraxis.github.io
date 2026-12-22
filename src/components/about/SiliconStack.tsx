"use client";

/**
 * Fig. 1 on Event Horizon: "Equations to silicon".
 * Four translucent slabs (signal math, RTL, 45 nm layout, board) in a flat
 * 2:1 projection, with one gold pulse falling through them.
 * SVG + Framer Motion only. Tilts with the cursor, spreads apart on hover,
 * and holds still for prefers-reduced-motion.
 */

import React, { useId, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

const GOLD = "#E3B062";
const GOLD_SOFT = "#F1D6A6";
const COPPER = "rgba(214,150,90,";
const BONE = "rgba(236,224,202,";
const BLUE = "rgba(143,179,255,";
const MONO = "var(--font-plex-mono), monospace";

/* Plane = square of half-size H in local (u, v) space, projected 2:1-ish. */
const H = 88;
const SX = 1.0; // horizontal stretch per unit
const SY = 0.4; // vertical squash per unit (flatter than true isometric)
const ISO = `matrix(${SX} ${SY} ${-SX} ${SY} 0 0)`;
const HALF_W = 2 * H * SX; // 176
const HALF_H = 2 * H * SY; // ~77
const CX = 204;
const TOP = 84;
const GAP = 150;
const GAP_OPEN = 162;
const THICK = 6; // slab thickness on screen
const VB_W = 640;
const VB_H = 660;

const PERIOD = 4.4;
const FALL = 3.2;

const LAYERS = [
  { code: "01", name: "Signal math" },
  { code: "02", name: "RTL microarchitecture" },
  { code: "03", name: "45nm layout" },
  { code: "04", name: "FPGA & PCB" },
];

const loop = (duration: number, extra: object = {}) => ({
  duration,
  repeat: Infinity,
  ease: "linear" as const,
  ...extra,
});

const hitTime = (i: number) => ((i / 3) * FALL) / PERIOD;

/* text printed flat on a plane */
function PlaneText({ u, v, children, size = 6, fill = `${BONE}0.45)`, anchor = "start" }: {
  u: number;
  v: number;
  children: React.ReactNode;
  size?: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
}) {
  return (
    <text x={u} y={v} fontFamily={MONO} fontSize={size} fill={fill} textAnchor={anchor} letterSpacing="0.06em">
      {children}
    </text>
  );
}

/* ---------- 01 · signal math ---------- */

const PAD = 10; // inner padding for clipped content

function sinePath(amp: number, wl: number, from: number, to: number, v: number) {
  let d = "";
  for (let u = from; u <= to; u += 2) {
    const env = 0.55 + 0.45 * Math.cos((u / 120) * Math.PI);
    const y = v + amp * env * Math.sin((u / wl) * Math.PI * 2);
    d += `${d ? "L" : "M"}${u.toFixed(1)} ${y.toFixed(2)}`;
  }
  return d;
}

function spectrum(v: number) {
  let line = "";
  for (let u = -H + PAD; u <= H - PAD; u += 1.5) {
    const peak = 36 * Math.exp(-((u - 20) ** 2) / 70) + 15 * Math.exp(-((u + 42) ** 2) / 50) + 8 * Math.exp(-((u - 58) ** 2) / 30);
    const noise = 1.8 * Math.abs(Math.sin(u * 1.9) + 0.7 * Math.sin(u * 3.7 + 1.3));
    line += `${line ? "L" : "M"}${u.toFixed(1)} ${(v - peak - noise).toFixed(1)}`;
  }
  const area = `${line}L${H - PAD} ${v}L${-H + PAD} ${v}Z`;
  return { line, area };
}
const SPEC = spectrum(-4);

function SignalLayer({ still, clip, uid }: { still: boolean; clip: string; uid: string }) {
  return (
    <g>
      <g clipPath={`url(#${clip})`}>
        {/* graticule */}
        {[-60, -40, -20, 0, 20, 40, 60].map((g) => (
          <line key={`h${g}`} x1={-H} x2={H} y1={g} y2={g} stroke={`${BONE}0.06)`} strokeWidth={0.5} />
        ))}
        {[-60, -30, 0, 30, 60].map((g) => (
          <line key={`v${g}`} x1={g} x2={g} y1={-H} y2={H} stroke={`${BONE}0.06)`} strokeWidth={0.5} />
        ))}
        <path d={SPEC.area} fill={`url(#ss-spec-${uid})`} />
        <motion.path
          d={SPEC.line}
          fill="none"
          stroke={GOLD}
          strokeWidth={1.2}
          style={{ filter: "drop-shadow(0 0 2.5px rgba(227,176,98,0.85))" }}
          animate={still ? undefined : { opacity: [0.7, 1, 0.7] }}
          transition={loop(2.4, { ease: "easeInOut" })}
        />
        <line x1={-H + PAD} x2={H - PAD} y1={-4} y2={-4} stroke={`${BONE}0.25)`} strokeWidth={0.6} />
        {/* sweeping tuning marker */}
        {!still && (
          <motion.g animate={{ x: [-70, 70, -70] }} transition={loop(7, { ease: "easeInOut" })}>
            <line x1={0} x2={0} y1={-60} y2={-4} stroke={`${BLUE}0.7)`} strokeWidth={0.6} strokeDasharray="2 2" />
            <circle cx={0} cy={-4} r={1.6} fill={`${BLUE}0.9)`} />
          </motion.g>
        )}
        {/* locked carrier */}
        <g transform="translate(20 -44)">
          <path d="M-7 -4V-7H-4M4 -7H7V-4M7 4V7H4M-4 7H-7V4" fill="none" stroke={GOLD_SOFT} strokeWidth={0.7} />
        </g>
        {/* time-domain trace */}
        <motion.path
          d={sinePath(11, 26, -H - 60, H + 60, 40)}
          fill="none"
          stroke={GOLD_SOFT}
          strokeOpacity={0.8}
          strokeWidth={0.9}
          animate={still ? undefined : { x: [0, -26] }}
          transition={loop(1.1)}
        />
        <line x1={-H + PAD} x2={H - PAD} y1={40} y2={40} stroke={`${BONE}0.1)`} strokeWidth={0.5} />
      </g>
      <PlaneText u={-H + 12} v={-H + 16} size={7} fill={`${GOLD}`}>
        y[n] = Σ h[k]·x[n−k]
      </PlaneText>
      <PlaneText u={-H + 12} v={H - 8}>X(f) · 6.4 → 9.0 GHz</PlaneText>
      <PlaneText u={H - 12} v={-H + 16} anchor="end">
        FFT 1024
      </PlaneText>
    </g>
  );
}

/* ---------- 02 · RTL ---------- */

const BLOCKS = [
  { u: -70, v: -68, w: 40, h: 26, n: "FETCH" },
  { u: -14, v: -70, w: 46, h: 30, n: "DECODE" },
  { u: 44, v: -66, w: 30, h: 24, n: "CSR" },
  { u: -72, v: -18, w: 34, h: 40, n: "REGFILE" },
  { u: -20, v: -16, w: 50, h: 34, n: "ALU" },
  { u: 44, v: -20, w: 32, h: 42, n: "MAC" },
  { u: -70, v: 40, w: 40, h: 28, n: "FSM" },
  { u: -12, v: 36, w: 44, h: 32, n: "LSU" },
  { u: 46, v: 40, w: 30, h: 30, n: "SRAM" },
];
const WIRES: [number, number][][] = [
  [[-30, -55], [-14, -55]],
  [[32, -55], [44, -55]],
  [[9, -40], [9, -16]],
  [[-38, 2], [-20, 2]],
  [[30, 1], [44, 1]],
  [[5, 18], [5, 36]],
  [[32, 52], [46, 52]],
  [[-30, 54], [-12, 54]],
  [[-50, -42], [-50, -18]],
  [[-55, 22], [-55, 40]],
  [[60, 22], [60, 40]],
  [[59, -42], [59, -20]],
];

function RtlLayer({ still }: { still: boolean }) {
  return (
    <g>
      {/* clock tree */}
      <path d="M-80 82H80M-50 82V72M0 82V72M50 82V72" fill="none" stroke={`${BLUE}0.35)`} strokeWidth={0.6} />
      <PlaneText u={-80} v={79} size={5}>
        CLK
      </PlaneText>
      {WIRES.map((pts, i) => (
        <polyline key={i} points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={`${BONE}0.32)`} strokeWidth={0.7} />
      ))}
      {BLOCKS.map((b) => (
        <g key={b.n}>
          <rect x={b.u} y={b.v} width={b.w} height={b.h} fill={`${BLUE}0.07)`} stroke={`${BONE}0.55)`} strokeWidth={0.7} />
          <PlaneText u={b.u + b.w / 2} v={b.v + b.h / 2 + 2} size={5.2} anchor="middle" fill={`${BONE}0.6)`}>
            {b.n}
          </PlaneText>
        </g>
      ))}
      {!still &&
        WIRES.map((pts, i) => (
          <motion.circle
            key={`p${i}`}
            r={1.6}
            fill={GOLD_SOFT}
            style={{ filter: "drop-shadow(0 0 2px rgba(241,214,166,0.95))" }}
            animate={{ cx: pts.map((p) => p[0]), cy: pts.map((p) => p[1]), opacity: [0, 1] }}
            transition={loop(0.7 + (i % 3) * 0.25, { delay: (i * 0.31) % 2.4, repeatDelay: 0.9 + (i % 4) * 0.3 })}
          />
        ))}
    </g>
  );
}

/* ---------- 03 · 45nm layout ---------- */

const ROWS = Array.from({ length: 8 }, (_, i) => -80 + i * 20);
const M1 = ROWS.flatMap((r, i) =>
  [0, 1].map((k) => {
    const v = r + 6 + k * 8;
    const a = -H + 6 + ((i * 31 + k * 17) % 36);
    const b = H - 6 - ((i * 47 + k * 23) % 40);
    return { v, a, b, key: `${i}-${k}` };
  }),
);
const M2 = Array.from({ length: 12 }, (_, i) => {
  const u = -78 + i * 14;
  const a = -80 + ((i * 29) % 46);
  const b = 14 + ((i * 41) % 64);
  return { u, a, b };
});

function LayoutLayer({ still }: { still: boolean }) {
  return (
    <g>
      {/* standard-cell rows */}
      {ROWS.map((r, i) => (
        <rect key={r} x={-H + 4} y={r} width={2 * H - 8} height={20} fill={i % 2 ? "rgba(143,179,255,0.035)" : "rgba(236,224,202,0.025)"} />
      ))}
      {ROWS.map((r) => (
        <line key={`rail${r}`} x1={-H + 4} x2={H - 4} y1={r} y2={r} stroke={`${BONE}0.16)`} strokeWidth={1.4} />
      ))}
      {/* metal 1 */}
      {M1.map((t, i) => (
        <g key={t.key}>
          <line x1={t.a} x2={t.b} y1={t.v} y2={t.v} stroke={`${BLUE}0.26)`} strokeWidth={1.6} />
          <motion.line
            x1={t.a}
            x2={t.b}
            y1={t.v}
            y2={t.v}
            stroke={i % 4 === 0 ? GOLD : "rgba(201,218,254,0.95)"}
            strokeWidth={1.6}
            initial={{ opacity: 0 }}
            animate={still ? { opacity: i % 5 === 0 ? 0.55 : 0 } : { opacity: [0, 0.95, 0] }}
            transition={still ? undefined : loop(1.2, { ease: "easeInOut", delay: (i * 0.47) % 4, repeatDelay: 2.6 + (i % 5) * 0.6 })}
          />
        </g>
      ))}
      {/* metal 2 + vias */}
      {M2.map((v, i) => (
        <g key={`m2${i}`}>
          <line x1={v.u} x2={v.u} y1={v.a} y2={v.b} stroke={`${COPPER}0.38)`} strokeWidth={1.1} />
          <rect x={v.u - 1.8} y={v.a - 1.8} width={3.6} height={3.6} fill={`${BONE}0.5)`} />
          <rect x={v.u - 1.8} y={v.b - 1.8} width={3.6} height={3.6} fill={`${BONE}0.5)`} />
        </g>
      ))}
      <PlaneText u={H - 8} v={H - 6} anchor="end" size={5.5}>
        M1 · M2 · VIA12 · 45nm
      </PlaneText>
    </g>
  );
}

/* ---------- 04 · board ---------- */

const TRACES: { d: string; end: [number, number] }[] = [];
for (let k = -3; k <= 3; k++) {
  const o = k * 6;
  const far = 70;
  const bend = 34 + Math.abs(k) * 3;
  TRACES.push({ d: `M22 ${o} L${bend} ${o} L${far} ${o * 2.6}`, end: [far, o * 2.6] });
  TRACES.push({ d: `M-22 ${o} L${-bend} ${o} L${-far} ${o * 2.6}`, end: [-far, o * 2.6] });
  TRACES.push({ d: `M${o} 22 L${o} ${bend} L${o * 2.6} ${far}`, end: [o * 2.6, far] });
  TRACES.push({ d: `M${o} -22 L${o} ${-bend} L${o * 2.6} ${-far}`, end: [o * 2.6, -far] });
}

function BoardLayer({ still }: { still: boolean }) {
  return (
    <g>
      {/* mounting holes + silkscreen */}
      {[[-76, -76], [76, -76], [-76, 76], [76, 76]].map(([u, v]) => (
        <circle key={`${u}${v}`} cx={u} cy={v} r={3.2} fill="none" stroke={`${COPPER}0.55)`} strokeWidth={0.8} />
      ))}
      {TRACES.map((t, i) => (
        <path key={i} d={t.d} fill="none" stroke={`${COPPER}0.5)`} strokeWidth={0.85} />
      ))}
      {TRACES.map((t, i) => (
        <circle key={`pad${i}`} cx={t.end[0]} cy={t.end[1]} r={1.8} fill={`${COPPER}0.35)`} stroke={`${COPPER}0.75)`} strokeWidth={0.5} />
      ))}
      {/* signals travelling out along a few traces */}
      {!still &&
        TRACES.filter((_, i) => i % 5 === 0).map((t, i) => (
          <motion.path
            key={`run${i}`}
            d={t.d}
            fill="none"
            stroke={GOLD_SOFT}
            strokeWidth={1.1}
            strokeDasharray="5 120"
            animate={{ strokeDashoffset: [5, -90] }}
            transition={loop(1.4, { delay: FALL + i * 0.08, repeatDelay: PERIOD - 1.4 })}
          />
        ))}
      {/* IC package: outer body, die, core */}
      <rect x={-22} y={-22} width={44} height={44} rx={1.5} fill="rgba(8,8,10,0.95)" stroke={GOLD} strokeOpacity={0.85} strokeWidth={1} />
      <rect x={-13} y={-13} width={26} height={26} fill="rgba(227,176,98,0.06)" stroke={GOLD} strokeOpacity={0.55} strokeWidth={0.6} />
      <circle cx={-17} cy={-17} r={1.4} fill={`${BONE}0.5)`} />
      <motion.rect
        x={-5}
        y={-5}
        width={10}
        height={10}
        fill={GOLD}
        animate={still ? { opacity: 0.55 } : { opacity: [0.35, 0.35, 1, 0.45, 0.35] }}
        transition={still ? undefined : loop(PERIOD, { times: [0, FALL / PERIOD - 0.01, FALL / PERIOD + 0.02, FALL / PERIOD + 0.14, 1] })}
        style={{ filter: "drop-shadow(0 0 4px rgba(227,176,98,0.9))" }}
      />
      <PlaneText u={-H + 14} v={H - 8} size={5.5}>
        U1 · XC7Z020 · 4-LAYER FR4
      </PlaneText>
    </g>
  );
}

/* ---------- the figure ---------- */

export function SiliconStack() {
  const reduce = useReducedMotion();
  const still = !!reduce;
  const uid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const gap = hover === null ? GAP : GAP_OPEN;
  const ys = LAYERS.map((_, i) => TOP + i * gap);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 60, damping: 14 });
  const rotateY = useSpring(ry, { stiffness: 60, damping: 14 });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (still || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 14);
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
    setHover(null);
  };

  const plane = `M${-H} ${-H}H${H}V${H}H${-H}Z`;
  const inner = `M${-H + PAD} ${-H + PAD}H${H - PAD}V${H - PAD}H${-H + PAD}Z`;
  const clip = `ss-clip-${uid}`;
  const ease = [0.2, 0.8, 0.2, 1] as const;
  const fall = { duration: PERIOD, repeat: Infinity, ease: "linear" as const, times: [0, FALL / PERIOD, 1] };
  // screen-space diamond for the slab's side faces
  const side = `M${-HALF_W} 0L0 ${HALF_H}L${HALF_W} 0L${HALF_W} ${THICK}L0 ${HALF_H + THICK}L${-HALF_W} ${THICK}Z`;

  return (
    <motion.div onPointerMove={onMove} onPointerLeave={onLeave} style={{ rotateX, rotateY, transformPerspective: 1100 }} className="relative">
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Four stacked layers, from signal math through RTL and 45 nanometre layout down to an FPGA and PCB board, with a gold pulse travelling down through them."
      >
        <defs>
          <clipPath id={clip}>
            <path d={inner} />
          </clipPath>
          <radialGradient id={`ss-glow-${uid}`}>
            <stop offset="0%" stopColor={GOLD_SOFT} stopOpacity="1" />
            <stop offset="30%" stopColor={GOLD} stopOpacity="0.6" />
            <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`ss-spec-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD} stopOpacity="0.28" />
            <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`ss-tail-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD} stopOpacity="0" />
            <stop offset="100%" stopColor={GOLD_SOFT} stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={`ss-face-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(24,24,30,0.9)" />
            <stop offset="100%" stopColor="rgba(10,10,13,0.9)" />
          </linearGradient>
        </defs>

        {/* the spine the signal travels down */}
        <motion.line
          x1={CX}
          x2={CX}
          initial={false}
          animate={{ y1: ys[0], y2: ys[3] }}
          transition={{ duration: 0.6, ease }}
          stroke={GOLD}
          strokeOpacity={0.38}
          strokeWidth={0.8}
          strokeDasharray="3 4"
        />

        {/* bottom slab first so upper slabs sit over it */}
        {[3, 2, 1, 0].map((i) => {
          const active = hover === i;
          const t = hitTime(i);
          return (
            <motion.g
              key={i}
              initial={false}
              animate={{ y: ys[i] }}
              transition={{ duration: 0.6, ease }}
              onPointerEnter={() => setHover(i)}
            >
              {/* slab thickness */}
              <path d={side} fill="rgba(6,6,8,0.92)" stroke={GOLD} strokeOpacity={active ? 0.6 : 0.22} strokeWidth={0.7} transform={`translate(${CX} 0)`} />
              <g transform={`translate(${CX} 0)`}>
                <g transform={ISO}>
                  <path
                    d={plane}
                    fill={`url(#ss-face-${uid})`}
                    fillOpacity={active ? 0.98 : 0.86}
                    stroke={GOLD}
                    strokeOpacity={active ? 1 : 0.55}
                    strokeWidth={active ? 1.2 : 0.8}
                    style={{ transition: "stroke-opacity 0.4s ease, fill-opacity 0.4s ease" }}
                  />
                  <path d={inner} fill="none" stroke={`${BONE}0.07)`} strokeWidth={0.5} />
                  {i === 0 && <SignalLayer still={still} clip={clip} uid={uid} />}
                  {i === 1 && <RtlLayer still={still} />}
                  {i === 2 && <LayoutLayer still={still} />}
                  {i === 3 && <BoardLayer still={still} />}
                  {/* ripple where the pulse lands (board has its own core flash) */}
                  {!still && i < 3 && (
                    <>
                      {[0, 0.05].map((lag, k) => (
                        <motion.circle
                          key={k}
                          cx={0}
                          cy={0}
                          r={12}
                          fill="none"
                          stroke={GOLD}
                          strokeWidth={k ? 0.6 : 1.1}
                          animate={{ opacity: [0, 0, 0.9, 0, 0], scale: [0.3, 0.3, 1, 3.2, 3.2] }}
                          transition={loop(PERIOD, {
                            times: [0, Math.max(0.001, t + lag - 0.005), t + lag + 0.01, t + lag + 0.16, 1],
                          })}
                          style={{ transformBox: "fill-box", transformOrigin: "center" }}
                        />
                      ))}
                    </>
                  )}
                </g>
              </g>

              {/* caption with a leader from the slab's right corner */}
              <line x1={CX + HALF_W + 6} x2={CX + HALF_W + 24} y1={0} y2={0} stroke={GOLD} strokeOpacity={active ? 0.9 : 0.4} strokeWidth={0.8} />
              <text
                x={CX + HALF_W + 30}
                y={4}
                fontFamily={MONO}
                fontSize={11.5}
                letterSpacing="0.12em"
                fill={active ? GOLD_SOFT : `${BONE}0.6)`}
                style={{ transition: "fill 0.3s ease" }}
              >
                {LAYERS[i].code} · {LAYERS[i].name.toUpperCase()}
              </text>
              <rect x={CX - HALF_W} y={-HALF_H} width={VB_W - (CX - HALF_W)} height={HALF_H * 2 + THICK} fill="transparent" />
            </motion.g>
          );
        })}

        {/* the gold pulse with a comet tail */}
        {!still ? (
          <motion.g
            animate={{ y: [ys[0], ys[3], ys[3]], opacity: [0, 1, 1, 0, 0] }}
            transition={{ y: fall, opacity: { ...fall, times: [0, 0.04, FALL / PERIOD - 0.01, FALL / PERIOD + 0.05, 1] } }}
            style={{ pointerEvents: "none" }}
          >
            <rect x={CX - 1} y={-70} width={2} height={70} fill={`url(#ss-tail-${uid})`} />
            <circle cx={CX} cy={0} r={18} fill={`url(#ss-glow-${uid})`} />
            <circle cx={CX} cy={0} r={2.8} fill="#FFF6E4" />
          </motion.g>
        ) : (
          <g transform={`translate(0 ${ys[0]})`}>
            <circle cx={CX} cy={0} r={18} fill={`url(#ss-glow-${uid})`} />
            <circle cx={CX} cy={0} r={2.8} fill="#FFF6E4" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}
